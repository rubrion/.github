#!/usr/bin/env python3
"""Narration with ElevenLabs (eleven_v4 by default): one clip per subtitle line.

    python3 narrate.py [ids...]          # every line whose text changed, or the ids given
    python3 narrate.py --lang en         # another narration language (default: video.json "lang")
    python3 narrate.py --voices          # list the voices this key can use
    python3 narrate.py --dry-run         # what would be generated, and what it costs

Reads ./subs.json ({id: {<lang>: text}}) and ./video.json ("lang", "voice"):

    "voice": {"voices": {"pt": "renato", "en": "james"}}     # library names, or raw voice ids
    (optional overrides: "model", "speed", "stability", "similarity", "style")

Writes voice/<lang>/<id>.wav (48 kHz mono, trimmed) and voice/<lang>/durations.json.

Why each step:
- with-timestamps returns when every character is spoken, so each clip is cut
  just after its last character. TTS models sometimes leave a burst of noise
  after the sentence (it sounds like a small explosion under the music), and
  its quiet gap looks like any pause between words, so silence detection
  alone cannot find it.
- Clips are cached by (text, voice settings): the free plan has 10,000
  characters a month, and a 3-minute video is about 2,000.
- Long internal pauses are capped, so the pace stays brisk.

The key comes from $ELEVENLABS_API_KEY, or from the file named by
$ELEVENLABS_KEY_FILE (a KEY=value line). It is never printed.
"""
import base64, hashlib, json, os, re, subprocess, sys, urllib.request, wave

D = os.getcwd()
CFG = json.load(open(os.path.join(D, "video.json")))
SUBS = json.load(open(os.path.join(D, "subs.json")))
LANG = (sys.argv[sys.argv.index("--lang") + 1] if "--lang" in sys.argv else
        os.environ.get("PROMO_LANG") or CFG.get("lang", "en"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import library
# A voice is a library preset name (library.py list) or a raw ElevenLabs id.
# The preset brings its own model and settings; video.json "voice" overrides them.
_cfg = dict(CFG.get("voice", {}))
_choice = (_cfg.pop("voices", None) or {}).get(LANG) or _cfg.pop("voice_id", "")
_preset = library.voice(_choice) or {}
V = {"model": "eleven_v4", "speed": 1.05, "stability": 0.45, "similarity": 0.8, "style": 0.3,
     **{k: _preset[k] for k in ("model", "speed", "stability", "similarity", "style") if k in _preset}, **_cfg}
V["voice_id"] = _preset.get("voice_id", _choice)
OUT = os.path.join(D, "voice", LANG)
CACHE = os.path.join(OUT, "cache")
SR = 48000
API = "https://api.elevenlabs.io"


def key():
    k = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if not k and os.environ.get("ELEVENLABS_KEY_FILE"):
        for line in open(os.path.expanduser(os.environ["ELEVENLABS_KEY_FILE"])):
            m = re.match(r"\s*([A-Z_]*KEY[A-Z_]*)\s*=\s*\"?([^\"\s]+)", line)
            if m:
                k = m.group(2)
                break
    if not k:
        sys.exit("No ElevenLabs key: set ELEVENLABS_API_KEY or ELEVENLABS_KEY_FILE.")
    return k


def call(path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 method="POST" if body is not None else "GET",
                                 headers={"xi-api-key": key(), "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"ElevenLabs {e.code} on {path}: {e.read().decode(errors='replace')[:300]}")


def text_of(cid):
    t = SUBS[cid][LANG]
    # Read as spoken: the subtitle may say "e-mail" or show quotes the voice should not stumble on.
    return re.sub(r"[“”]", "", t)


def fingerprint(cid):
    return hashlib.sha256(json.dumps([text_of(cid), V], sort_keys=True).encode()).hexdigest()[:16]


def synth(cid):
    body = {"text": text_of(cid), "model_id": V["model"], "language_code": LANG.split("-")[0],
            "voice_settings": {"stability": V["stability"], "similarity_boost": V["similarity"],
                               "style": V["style"], "speed": V["speed"]}}
    d = call(f"/v1/text-to-speech/{V['voice_id']}/with-timestamps?output_format=pcm_{SR}", body)
    pcm = base64.b64decode(d["audio_base64"])
    a = d.get("alignment") or d.get("normalized_alignment") or {}
    chars, ends, starts = a.get("characters", []), a.get("character_end_times_seconds", []), a.get("character_start_times_seconds", [])
    spoken = [i for i, ch in enumerate(chars) if ch.strip()]
    begin = max(0.0, (starts[spoken[0]] if spoken else 0) - 0.04)
    end = (ends[spoken[-1]] if spoken else len(pcm) / 2 / SR) + 0.12
    raw = os.path.join(CACHE, f"{cid}.{fingerprint(cid)}.raw.wav")
    with wave.open(raw, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm[int(begin * SR) * 2: int(end * SR) * 2])
    return raw


def finish(cid, raw):
    out = os.path.join(OUT, f"{cid}.wav")
    # Cap pauses inside the line at ~0.2 s; leave the edges alone (already trimmed).
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af",
                    "silenceremove=stop_periods=-1:stop_duration=0.24:stop_threshold=-42dB:stop_silence=0.18",
                    "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", out], check=True)
    with wave.open(out) as w:
        return round(w.getnframes() / SR, 3)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--") and a != LANG]
    if "--voices" in sys.argv:
        vs = call("/v2/voices?page_size=100").get("voices", [])
        for v in vs:
            lab = v.get("labels") or {}
            print(f"{v['voice_id']}  {v['name']:45s} {lab.get('gender','')} {lab.get('accent','')} {v.get('category','')}")
        return
    if not V.get("voice_id"):
        sys.exit(f'No voice for "{LANG}": set video.json voice.voices.{LANG} (run with --voices to list them).')
    os.makedirs(CACHE, exist_ok=True)
    todo = []
    for cid in SUBS:
        if args and cid not in args:
            continue
        cached = [f for f in os.listdir(CACHE) if f.startswith(f"{cid}.{fingerprint(cid)}.")]
        if args or not cached:
            todo.append(cid)
    chars = sum(len(text_of(c)) for c in todo)
    sub = call("/v1/user/subscription")
    left = sub.get("character_limit", 0) - sub.get("character_count", 0)
    print(f"{len(todo)} line(s) to generate, {chars} characters; {left} left this period ({sub.get('tier')}).")
    if chars > left:
        sys.exit("Not enough characters left: shorten the script, or generate fewer lines.")
    if "--dry-run" in sys.argv:
        return
    meta_path = os.path.join(OUT, "durations.json")
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    for cid in SUBS:
        if cid in todo:
            raw = synth(cid)
            print(f"  {cid}: generated")
        else:
            raw = os.path.join(CACHE, next(f for f in os.listdir(CACHE) if f.startswith(f"{cid}.{fingerprint(cid)}.")))
        meta[cid] = finish(cid, raw)
    for gone in set(meta) - set(SUBS):
        meta.pop(gone)
    json.dump(meta, open(meta_path, "w"), indent=1)
    total = sum(meta.values())
    text = sum(len(text_of(c)) for c in SUBS)
    print(f"{len(meta)} clips, {total:.1f}s of speech, {text / max(total, 0.1):.1f} chars/s")


main()
