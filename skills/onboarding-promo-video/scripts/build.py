#!/usr/bin/env python3
"""Cut the raw takes into a time-boxed video: title card, takes, end card,
one burned subtitle track, narration ducking a soundtrack.

    python3 build.py              # run in the project folder (video.json, subs.json, raw/, voice/)
    PROMO_LANG=en python3 build.py   # the same video narrated and subtitled in English

Each subtitle line covers a group of recorded cues. A group is sped up as much
as the time budget needs, but never below the time its narration takes, so the
dull stretches (cursor travel, typing, waiting) shrink most.

Every ffmpeg call cuts one piece at a time, inside a systemd scope capped at
3 GB of RAM and 6 cores, at low priority. A filter graph that trimmed one
1080p input many times at once buffered frames until the machine froze.

Outputs (out/):
  <name>-<lang>.mp4            narrated, subtitles burned in
  <name>-<lang>-no-subtitles.mp4   silent, no subtitles (cut to that language's narration)
  subtitles/<name>.<lang>.srt / .vtt for every language in subs.json
  poster.png
"""
import json, os, re, shutil, subprocess, sys, wave

import numpy as np

D = os.getcwd()
HERE = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(os.path.join(D, "video.json")))
SUBS = json.load(open(os.path.join(D, "subs.json")))
NAME = CFG["name"]
LANG = os.environ.get("PROMO_LANG") or CFG.get("lang", "en")      # the narrated, burned-in language
FORMAT = os.environ.get("PROMO_FORMAT") or CFG.get("format", "desktop")
W, H = {"desktop": (1920, 1080), "mobile": (1080, 1920)}[FORMAT]
OUT = os.path.join(D, "out", FORMAT)
SUBS_DIR = os.path.join(OUT, "srt")    # not "subtitles"/"subs": VLC auto-loads those folders as a second track over the burned-in one
TMP = os.path.join(D, "tmp")
RAW = os.path.join(D, "raw", FORMAT)
VOICE = os.path.join(D, "voice", LANG)

BRAND = {"background": "0x111f4d", "text": "white", "muted": "0x9fb3e6", **CFG.get("brand", {})}
FONT = CFG.get("font", {}).get("bold", "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf")
FONT_R = CFG.get("font", {}).get("regular", "/usr/share/fonts/opentype/inter/Inter-Regular.otf")
ASS_FONT = CFG.get("font", {}).get("ass", "Inter SemiBold")
CARD, END, FADE = CFG.get("titleSeconds", 3.5), CFG.get("endSeconds", 3.5), CFG.get("fadeSeconds", 0.3)
LIMIT = CFG.get("maxSeconds", 180.0)        # the whole video, cards included
MAX_SPEED = CFG.get("maxSpeed", 6.0)        # beyond this the screen becomes a blur
SEQUENCE = [(s[0], s[1]) for s in CFG.get("sequence", [])]  # [[take, [cue ids] | null], ...]
NO_SPEED = set(CFG.get("noSpeed", []))      # groups shown at 1x (animations already timed to their voice)
CAPS = CFG.get("cap", {})                   # {id: seconds} or {id: "until:<cue id>"}

for d in (OUT, SUBS_DIR, TMP):
    os.makedirs(d, exist_ok=True)

SAFE = ["systemd-run", "--user", "--scope", "--quiet", "-p", "MemoryMax=3G", "-p", "CPUQuota=600%", "nice", "-n", "15"]
if not shutil.which("systemd-run"):
    SAFE = ["nice", "-n", "15"]
ENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", "-r", "30", "-threads", "4", "-an"]


def ff(*args):
    subprocess.run([*SAFE, "ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def duration(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                                capture_output=True, text=True).stdout)


def voice_len(cid):
    p = os.path.join(VOICE, f"{cid}.wav")
    return duration(p) if os.path.exists(p) else 0.0


def read_time(text):
    return 1.2 + len(text) / 16.0


def keep_ranges(meta, lead=0.3):
    start = max(0.0, meta["cues"][0]["start"] - lead)
    end = meta["duration"] - 0.3
    ranges, cur = [], start
    for c in sorted(meta["cuts"], key=lambda c: c["start"]):
        if c["end"] <= cur:
            continue
        ranges.append((cur, c["start"]))
        cur = c["end"]
    ranges.append((cur, end))
    return [(a, b) for a, b in ranges if b - a > 0.05]


def clip(ranges, a, b):
    return [(max(x, a), min(y, b)) for x, y in ranges if min(y, b) - max(x, a) > 0.05]


# ---- groups: one subtitle each ----
if not SEQUENCE:
    sys.exit('video.json "sequence" is empty: list the takes in play order, e.g. [["scene", null], ["tour", null]].')
take_groups = {}
for name in {t for t, _ in SEQUENCE}:
    meta = json.load(open(os.path.join(RAW, f"{name}.json")))
    keep = keep_ranges(meta)
    at = {c["id"]: c["start"] for c in meta["cues"]}
    starts = [c for c in meta["cues"] if c["id"] in SUBS]
    out = {}
    for k, c in enumerate(starts):
        # The take's lead-in belongs to its first cue only, not to the first
        # cue a script picks (an ad takes lines from the middle of a take).
        a = keep[0][0] if c is meta["cues"][0] else c["start"]
        b = starts[k + 1]["start"] if k + 1 < len(starts) else keep[-1][1]
        cap = CAPS.get(c["id"])
        if isinstance(cap, str) and cap.startswith("until:") and cap[6:] in at:
            b = min(b, at[cap[6:]])
        elif isinstance(cap, (int, float)):
            b = min(b, c["start"] + cap)
        parts = clip(keep, a, b)
        orig = sum(y - x for x, y in parts)
        if orig > 0:
            out[c["id"]] = {"take": name, "id": c["id"], "parts": parts, "orig": orig,
                            # Long enough to read the line and to hear its narration out.
                            "read": max(read_time(SUBS[c["id"]][LANG]), voice_len(c["id"]) + 0.8)}
    take_groups[name] = (out, [c["id"] for c in starts])

groups = []
for si, (name, ids) in enumerate(SEQUENCE):
    out, order = take_groups[name]
    for gid in (ids if ids is not None else order):
        if gid in out:
            groups.append({**out[gid], "seq": si})

budget = LIMIT - CARD - END - 1.0


def target(g, s):
    # Never shorter than the line: when the footage runs out first, its last
    # frame holds (see "hold" below), or the next line would talk over this one.
    if g["id"] in NO_SPEED:
        return max(g["orig"], g["read"])
    return max(g["read"], min(g["orig"], max(g["orig"] / s, g["orig"] / MAX_SPEED)))


lo, hi = 1.0, 100.0
for _ in range(60):
    mid = (lo + hi) / 2
    lo, hi = (mid, hi) if sum(target(g, mid) for g in groups) > budget else (lo, mid)
speed = hi
for g in groups:
    g["target"] = target(g, speed)
    g["factor"] = max(1.0, g["orig"] / g["target"])
    g["hold"] = max(0.0, g["target"] - g["orig"] / g["factor"])
total = sum(g["target"] for g in groups) + CARD + END
print(f"{FORMAT}: base speed {speed:.2f}x, video {total:.1f}s, {len(groups)} lines")
if total > LIMIT + 0.5:
    print(f"OVER BUDGET by {total - LIMIT:.1f}s: the narration alone does not fit. Shorten or merge lines.")


# ---- cards ----
def card(lines, dur, out):
    def esc(s):
        return s.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’").replace("%", "\\%")
    k = H / 1080 if FORMAT == "desktop" else W / 1080      # scale type to the frame's short side
    dt = []
    for ln in lines:
        font = FONT if ln.get("weight", "bold") == "bold" else FONT_R
        color = BRAND.get(ln.get("color", "text"), ln.get("color", "white"))
        dt.append(f"drawtext=fontfile={font}:text='{esc(ln['text'])}':fontsize={round(ln.get('size', 48) * k)}"
                  f":fontcolor={color}:x=(w-text_w)/2:y=h*{ln.get('y', 0.5)}-text_h/2")
    src = (f"color=c={BRAND['background']}:s={W}x{H}:r=30:d={dur},format=yuv420p,{','.join(dt)},"
           f"fade=t=in:d={FADE},fade=t=out:st={dur - FADE}:d={FADE}")
    ff("-f", "lavfi", "-i", src, *ENC, os.path.join(TMP, out))
    return out


shutil.rmtree(TMP)
os.makedirs(TMP)
def title_take(name):
    # video.json "titleTake": a take whose first cue starts a silent opening
    # (an animated logo splash, say); it runs to the end of the take.
    meta = json.load(open(os.path.join(RAW, f"{name}.json")))
    a = meta["cues"][0]["start"]
    dur = min(CARD, meta["duration"] - a)
    ff("-ss", f"{a:.3f}", "-t", f"{dur:.3f}", "-i", os.path.join(RAW, f"{name}.mkv"),
       "-vf", f"fps=30,scale={W}:{H},fade=t=out:st={dur - FADE:.3f}:d={FADE}", *ENC, os.path.join(TMP, "title.mp4"))
    return "title.mp4", dur


if CFG.get("titleTake"):
    first, CARD = title_take(CFG["titleTake"])
else:
    first = card(CFG.get("titleCard", [{"text": NAME, "size": 84, "y": 0.45}]), CARD, "title.mp4")
pieces = [first]

cues, t, n = [], CARD, 0
for gi, g in enumerate(groups):
    # A fade wherever the footage jumps: to another take, or to a moment of the
    # same take that doesn't follow on (an ad picks lines from all over a take).
    def follows(x, y):
        return x["take"] == y["take"] and abs(x["parts"][-1][1] - y["parts"][0][0]) < 0.5
    first = gi == 0 or groups[gi - 1]["seq"] != g["seq"] or not follows(groups[gi - 1], g)
    last = gi == len(groups) - 1 or groups[gi + 1]["seq"] != g["seq"] or not follows(g, groups[gi + 1])
    g_start = t
    src = os.path.join(RAW, f"{g['take']}.mkv")
    for pi, (a, b) in enumerate(g["parts"]):
        dur = (b - a) / g["factor"]
        vf = [f"setpts=(PTS-STARTPTS)/{g['factor']:.4f}", "fps=30", f"scale={W}:{H}"]
        if first and pi == 0:
            vf.append(f"fade=t=in:d={FADE}")
        if pi == len(g["parts"]) - 1 and g["hold"] > 0.01:
            vf.append(f"tpad=stop_mode=clone:stop_duration={g['hold']:.3f}")
            dur += g["hold"]
        if last and pi == len(g["parts"]) - 1 and dur > FADE * 2:
            vf.append(f"fade=t=out:st={dur - FADE:.3f}:d={FADE}")
        out = f"p{n:03d}.mp4"
        n += 1
        # -ss and -t before -i: input options, so only that stretch is decoded.
        ff("-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", src, "-vf", ",".join(vf), *ENC, os.path.join(TMP, out))
        pieces.append(out)
        t += dur
    cues.append((g_start + 0.15, t - 0.1, g["id"]))

pieces.append(card(CFG.get("endCard", [{"text": CFG.get("baseUrl", ""), "size": 56, "y": 0.45}]), END, "end.mp4"))


# ---- subtitles, every language in subs.json ----
def ts(x, sep=","):
    ms = int(round(x * 1000))
    h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


langs = sorted({l for v in SUBS.values() for l in v})
for lang in langs:
    with open(os.path.join(SUBS_DIR, f"{NAME}.{lang}.srt"), "w") as f:
        for i, (s, e, cid) in enumerate(cues, 1):
            # A non-breaking hyphen, so a line never wraps inside "e-mail".
            text = re.sub(r"(?<=\w)-(?=\w)", "\u2011", SUBS[cid].get(lang, ""))
            f.write(f"{i}\n{ts(s)} --> {ts(e)}\n{text}\n\n")
    with open(os.path.join(SUBS_DIR, f"{NAME}.{lang}.vtt"), "w") as f:
        f.write("WEBVTT\n\n")
        for s, e, cid in cues:
            f.write(f"{ts(s, '.')} --> {ts(e, '.')}\n{SUBS[cid].get(lang, '')}\n\n")

# ---- join, then burn ----
with open(os.path.join(TMP, "list.txt"), "w") as f:
    f.writelines(f"file '{p}'\n" for p in pieces)
silent = os.path.join(OUT, f"{NAME}-{LANG}-no-subtitles.mp4")
ff("-f", "concat", "-safe", "0", "-i", os.path.join(TMP, "list.txt"), "-c", "copy", "-movflags", "+faststart", silent)

# One flat gray box per line: BorderStyle 3 fills the outline area with OutlineColour.
# ASS units (PlayResY 288, scaled to the frame height): bottom-centred, clear of the content.
size, margin = (15, 24) if FORMAT == "desktop" else (9, 22)
style = (f"FontName={ASS_FONT},FontSize={size},PrimaryColour=&H00FFFFFF,"
         "OutlineColour=&H40363636,BackColour=&H40363636,BorderStyle=3,Outline=8,Shadow=0,"
         f"MarginV={margin},MarginL=40,MarginR=40,Alignment=2,WrapStyle=0")
final = os.path.join(OUT, f"{NAME}-{LANG}.mp4")
ff("-i", silent, "-vf", f"subtitles={os.path.join(SUBS_DIR, f'{NAME}.{LANG}.srt')}:force_style='{style}'",
   "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-threads", "4", "-an",
   "-movflags", "+faststart", os.path.join(TMP, "burned.mp4"))
ff("-ss", "1.5", "-i", silent, "-frames:v", "1", os.path.join(OUT, "poster.png"))

# ---- narration track, then mix.py puts it over the soundtrack ----
# Kept in out/<format>/.audio/<lang>/ so `mix.py` can redo just the sound.
CACHE = os.path.join(OUT, ".audio", LANG)
os.makedirs(CACHE, exist_ok=True)
SR = 48000
total_s = duration(silent)
voice = np.zeros(int((total_s + 1) * SR), dtype=np.float32)
for s0, _e, cid in cues:
    p = os.path.join(VOICE, f"{cid}.wav")
    if not os.path.exists(p):
        continue
    with wave.open(p) as w:
        assert w.getframerate() == SR and w.getnchannels() == 1, p
        c = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    # Short fades, so a clip never starts or stops on a non-zero sample (a click).
    fi, fo = min(len(c), int(0.008 * SR)), min(len(c), int(0.04 * SR))
    c[:fi] *= np.linspace(0, 1, fi)
    c[-fo:] *= np.linspace(1, 0, fo)
    i = int((s0 + 0.15) * SR)
    voice[i:i + len(c)] += c[: len(voice) - i]
with wave.open(os.path.join(CACHE, "voice.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(voice[: int(total_s * SR)], -1, 1) * 32767).astype(np.int16).tobytes())
shutil.move(os.path.join(TMP, "burned.mp4"), os.path.join(CACHE, "picture.mp4"))
subprocess.run([sys.executable, os.path.join(HERE, "mix.py")], check=True,
               env={**os.environ, "PROMO_LANG": LANG, "PROMO_FORMAT": FORMAT})
