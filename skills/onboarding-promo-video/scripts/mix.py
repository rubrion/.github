#!/usr/bin/env python3
"""Mix the narration over the soundtrack and put it on the video. Fast: no
re-cutting. build.py calls it; run it alone to adjust the background sound of
a video that is already built.

    python3 mix.py                         # settings from video.json "music"
    python3 mix.py --volume 0.08           # quieter music (0 to 1; default 0.15)
    python3 mix.py --duck 10               # music dips more under the voice (1 = no dip; default 6)
    python3 mix.py --track corporate-warm  # a track from the library (library.py list)
    python3 mix.py --style calm            # composed track: corporate | calm | upbeat | cinematic | tech
    python3 mix.py --prompt "lo-fi piano, warm, slow"   # describe any other music
    python3 mix.py --new                   # compose a fresh take of the same style/prompt
    python3 mix.py --file ~/song.mp3       # your own track instead (looped if short)
    python3 mix.py --synth                 # the offline synthesised track (no API)
    python3 mix.py --off                   # narration only
    python3 mix.py --save ...              # also write the settings to video.json
    PROMO_LANG=en PROMO_FORMAT=mobile python3 mix.py ...   # another cut

video.json:
    "music": {"volume": 0.15, "duck": 6, "style": "corporate", "prompt": null, "file": null, "enabled": true}

Tracks come from the shared library (library.py, ~/Videos/promo-library):
"music.track" names one. A style or prompt not yet in the library is composed
there once by ElevenLabs Music (Starter plan or above: commercial use), long
enough for any video, then reused; --new composes another take. A track
longer than the video is cut with a fade-out. Same key as narrate.py.

The mix: music sidechain-ducked by the voice, then one fixed gain to the
target loudness (default -16 LUFS) and a limiter. Single-pass loudnorm is
avoided: it rides the level like an AGC and lifts the music between lines.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, time, urllib.request

D = os.getcwd()
HERE = os.path.dirname(os.path.abspath(__file__))
CFG_PATH = os.path.join(D, "video.json")
CFG = json.load(open(CFG_PATH))
NAME = CFG["name"]
LANG = os.environ.get("PROMO_LANG") or CFG.get("lang", "en")
FORMAT = os.environ.get("PROMO_FORMAT") or CFG.get("format", "desktop")
OUT = os.path.join(D, "out", FORMAT)
CACHE = os.path.join(OUT, ".audio", LANG)       # voice.wav + picture.mp4, left by build.py
MUSIC = {"volume": CFG.get("musicVolume", 0.15), "duck": 6, "style": "corporate", "prompt": None, "file": None,
         "enabled": True, "synth": False, **CFG.get("music", {})}

from styles import STYLES
import library

ap = argparse.ArgumentParser()
ap.add_argument("--volume", type=float)
ap.add_argument("--duck", type=float)
ap.add_argument("--style", choices=sorted(STYLES))
ap.add_argument("--prompt")
ap.add_argument("--new", action="store_true")
ap.add_argument("--synth", action="store_true")
ap.add_argument("--file")
ap.add_argument("--track")
ap.add_argument("--off", action="store_true")
ap.add_argument("--save", action="store_true")
a = ap.parse_args()
if a.volume is not None: MUSIC["volume"] = max(0.0, min(1.0, a.volume))
if a.duck is not None: MUSIC["duck"] = max(1.0, a.duck)
if a.style: MUSIC.update(style=a.style, prompt=None, file=None, synth=False, track=None)
if a.prompt: MUSIC.update(prompt=a.prompt, file=None, synth=False, track=None)
if a.new: MUSIC["track"] = None
if a.track: MUSIC.update(track=a.track, file=None, synth=False)
if a.synth: MUSIC.update(synth=True, file=None, track=None)
if a.file: MUSIC.update(file=os.path.abspath(os.path.expanduser(a.file)), track=None)
if a.off: MUSIC["enabled"] = False
elif any(v for v in (a.volume, a.style, a.prompt, a.file, a.synth, a.track)): MUSIC["enabled"] = True

SAFE = ["systemd-run", "--user", "--scope", "--quiet", "-p", "MemoryMax=3G", "-p", "CPUQuota=600%", "nice", "-n", "15"]
if not shutil.which("systemd-run"):
    SAFE = ["nice", "-n", "15"]


def ff(*args):
    subprocess.run([*SAFE, "ffmpeg", "-y", "-loglevel", "error", *args], check=True)


voice = os.path.join(CACHE, "voice.wav")
picture = os.path.join(CACHE, "picture.mp4")
if not (os.path.exists(voice) and os.path.exists(picture)):
    sys.exit(f"Nothing to mix for {FORMAT}/{LANG}: run build.py first.")
total = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", picture],
                             capture_output=True, text=True).stdout)
tmp = os.path.join(CACHE, "tmp")
os.makedirs(tmp, exist_ok=True)

raw_mix = os.path.join(tmp, "mix_raw.wav")
if not MUSIC["enabled"] or MUSIC["volume"] <= 0:
    ff("-i", voice, "-af", "aformat=channel_layouts=stereo", "-t", f"{total:.3f}", raw_mix)
    desc = "no music"
else:
    track = None
    if MUSIC["file"]:
        track, loop = MUSIC["file"], ["-stream_loop", "-1"]
        desc = os.path.basename(track)
    elif MUSIC.get("track"):
        t = library.track(MUSIC["track"]) or sys.exit(f'No track "{MUSIC["track"]}" in {library.LIB}: library.py list')
        track, loop = t["path"], (["-stream_loop", "-1"] if t["seconds"] < total else [])
        desc = f"library track {MUSIC['track']}"
    elif not MUSIC["synth"]:
        # A style or prompt is composed into the library once, long enough for
        # any video, and reused from there: by this video and the next ones.
        prompt = MUSIC["prompt"] or STYLES.get(MUSIC["style"], STYLES["corporate"])
        name = MUSIC["style"] if not MUSIC["prompt"] else "prompt-" + hashlib.sha256(prompt.encode()).hexdigest()[:8]
        if a.new:
            n = 2
            while library.track(f"{name}-{n}"):
                n += 1
            name = f"{name}-{n}"
        t = library.track(name)
        if t is None or t["seconds"] < total:
            if not library.key():
                print("No ElevenLabs key: using the synthesised track.")
            else:
                dest = os.path.join(library.TRACK_DIR, f"{name}.mp3")
                os.makedirs(library.TRACK_DIR, exist_ok=True)
                minutes = max(3.5, total / 60 + 0.25)
                print(f"composing {name} into the library ({minutes:.1f} min, about {round(minutes * 800)} credits)…")
                library.compose_file(prompt, minutes * 60, dest)
                library.add_track(name, dest, library.seconds_of(dest), prompt=prompt,
                                  mood=MUSIC["style"] if not MUSIC["prompt"] else "", description="composed by mix.py")
                t = library.track(name)
        if t is not None:
            track, loop = t["path"], []
            desc = f"library track {name}"
            MUSIC["track"] = name
    if track is None:
        track, loop = os.path.join(D, f"music-{MUSIC['style']}.wav"), []
        if not os.path.exists(track) or float(subprocess.run(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", track],
                capture_output=True, text=True).stdout or 0) < total:
            subprocess.run([*SAFE, sys.executable, os.path.join(HERE, "music.py"), f"{total + 2:.2f}", track,
                            MUSIC["style"] if MUSIC["style"] in ("corporate", "calm", "upbeat") else "corporate"], check=True)
        desc = f"synthesised {MUSIC['style']}"
    # Every track is first levelled to -14 LUFS (where the approved synthesised
    # bed sits), so "volume" means the same for a composed track or a user file.
    level = subprocess.run(["ffmpeg", "-hide_banner", "-i", track, "-t", "120", "-af", "ebur128", "-f", "null", "-"],
                           capture_output=True, text=True).stderr
    level = float(level.rsplit("I:", 1)[1].split("LUFS")[0]) if "I:" in level else -14.0
    # A fade out on the music's last 3 s, so a looped or longer file ends cleanly.
    ff("-i", voice, *loop, "-i", track, "-filter_complex",
       "[0:a]aformat=channel_layouts=stereo,asplit=2[v][key];"
       f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={-14 - level:.2f}dB,volume={MUSIC['volume']},"
       f"afade=t=out:st={max(0, total - 3):.2f}:d=3[m];"
       f"[m][key]sidechaincompress=threshold=0.015:ratio={MUSIC['duck']}:attack=15:release=600:makeup=1[duck];"
       "[v][duck]amix=inputs=2:duration=first:normalize=0[a]",
       "-map", "[a]", "-t", f"{total:.3f}", raw_mix)
    desc += f", volume {MUSIC['volume']}, duck {MUSIC['duck']}"

meter = subprocess.run(["ffmpeg", "-hide_banner", "-i", raw_mix, "-af", "ebur128", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
integrated = float(meter.rsplit("I:", 1)[1].split("LUFS")[0])
target = CFG.get("loudness", -16)
mix = os.path.join(tmp, "mix.m4a")
ff("-i", raw_mix, "-af", f"volume={target - integrated:.2f}dB,alimiter=limit=0.84:level=false",
   "-c:a", "aac", "-b:a", "192k", mix)
final = os.path.join(OUT, f"{NAME}-{LANG}.mp4")
ff("-i", picture, "-i", mix, "-map", "0:v", "-map", "1:a", "-c", "copy", "-shortest", "-movflags", "+faststart", final)
shutil.rmtree(tmp)

if a.save:
    CFG["music"] = MUSIC
    CFG.pop("musicVolume", None)
    json.dump(CFG, open(CFG_PATH, "w"), indent=1, ensure_ascii=False)
print(f"done: {final} ({desc}, {target} LUFS)" + (" — saved to video.json" if a.save else ""))
