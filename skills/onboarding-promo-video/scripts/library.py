#!/usr/bin/env python3
"""The shared library of voices and music tracks, reused across videos.

Lives in the skill's library/ folder ($PROMO_LIBRARY overrides):
    voices.json          {name: {voice_id, lang, model, ..., description, use_for, sample}}
    voices/<name>.mp3    a short sample of each voice, to listen to
    tracks.json          {name: {file, seconds, mood, tags, description, prompt|source}}
    tracks/<name>.mp3

A project's video.json names them:
    "voice": {"voices": {"pt": "renato", "en": "james"}}      # names here, or raw ElevenLabs voice ids
    "music": {"track": "corporate-warm", "volume": 0.15, "duck": 6}

    python3 library.py list                       # voices and tracks, with what each is for
    python3 library.py find calm piano            # tracks/voices matching words (mood, tags, description)
    python3 library.py add-voice renato --id U9M8vn5UNn2nhPX9vRPE --lang pt \\
        --description "Warm and melodic, Brazilian, male" --use-for "onboarding, B2B, friendly"
    python3 library.py compose corporate-warm --prompt "..." --minutes 3.5 --mood uplifting --tags "piano,pads"
    python3 library.py compose calm-piano --style calm            # a built-in prompt (see STYLES in mix.py)
    python3 library.py import my-song ~/song.mp3 --mood energetic --tags "licensed" --description "..."
    python3 library.py preview corporate-warm                     # writes a 30 s preview next to the track
    python3 library.py remove <name>

Composing uses ElevenLabs Music (Starter plan or above: commercial use), about
800 credits a minute; tracks are composed long (3.5 min by default) so any
video can use them, trimmed with a fade-out. The key comes from
$ELEVENLABS_API_KEY or $ELEVENLABS_KEY_FILE and is never printed.
"""
import argparse, json, os, re, shutil, subprocess, sys, urllib.request

# Inside the skill by default, so the assets travel with it (its repo); $PROMO_LIBRARY overrides.
LIB = os.path.expanduser(os.environ.get("PROMO_LIBRARY",
                                        os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "library")))
VOICES = os.path.join(LIB, "voices.json")
TRACKS = os.path.join(LIB, "tracks.json")
TRACK_DIR = os.path.join(LIB, "tracks")


def load(path):
    return json.load(open(path)) if os.path.exists(path) else {}


def save(path, data):
    os.makedirs(LIB, exist_ok=True)
    json.dump(data, open(path, "w"), indent=1, ensure_ascii=False)


def voice(name_or_id):
    """A library voice preset by name, or None when it is a raw voice id."""
    return load(VOICES).get(name_or_id)


def track(name):
    t = load(TRACKS).get(name)
    if t:
        t = {**t, "path": os.path.join(LIB, t["file"])}
    return t


def key():
    k = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if not k and os.environ.get("ELEVENLABS_KEY_FILE"):
        for line in open(os.path.expanduser(os.environ["ELEVENLABS_KEY_FILE"])):
            m = re.match(r"\s*([A-Z_]*KEY[A-Z_]*)\s*=\s*\"?([^\"\s]+)", line)
            if m:
                return m.group(2)
    return k


def seconds_of(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                                capture_output=True, text=True).stdout or 0)


def compose_file(prompt, seconds, dest):
    k = key()
    if not k:
        sys.exit("No ElevenLabs key: set ELEVENLABS_API_KEY or ELEVENLABS_KEY_FILE.")
    body = json.dumps({"prompt": prompt, "music_length_ms": int(seconds * 1000), "force_instrumental": True}).encode()
    req = urllib.request.Request("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192", data=body,
                                 method="POST", headers={"xi-api-key": k, "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=900) as r:
            open(dest, "wb").write(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"ElevenLabs Music {e.code}: {e.read().decode(errors='replace')[:300]}")


def add_track(name, path, seconds, **meta):
    tracks = load(TRACKS)
    tracks[name] = {"file": os.path.relpath(path, LIB), "seconds": round(seconds, 1),
                    **{k: v for k, v in meta.items() if v}}
    save(TRACKS, tracks)


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list")
    f = sub.add_parser("find"); f.add_argument("words", nargs="+")
    v = sub.add_parser("add-voice"); v.add_argument("name"); v.add_argument("--id", required=True)
    v.add_argument("--lang", required=True); v.add_argument("--model", default="eleven_v4")
    v.add_argument("--speed", type=float, default=1.05); v.add_argument("--stability", type=float, default=0.45)
    v.add_argument("--similarity", type=float, default=0.8); v.add_argument("--style", type=float, default=0.3)
    v.add_argument("--description", default=""); v.add_argument("--use-for", default="")
    c = sub.add_parser("compose"); c.add_argument("name")
    g = c.add_mutually_exclusive_group(required=True); g.add_argument("--prompt"); g.add_argument("--style")
    c.add_argument("--minutes", type=float, default=3.5); c.add_argument("--mood", default="")
    c.add_argument("--tags", default=""); c.add_argument("--description", default="")
    i = sub.add_parser("import"); i.add_argument("name"); i.add_argument("file")
    i.add_argument("--mood", default=""); i.add_argument("--tags", default=""); i.add_argument("--description", default="")
    p = sub.add_parser("preview"); p.add_argument("name")
    r = sub.add_parser("remove"); r.add_argument("name")
    a = ap.parse_args()

    if a.cmd in ("list", "find"):
        words = [w.lower() for w in getattr(a, "words", [])]
        hit = lambda d: all(w in json.dumps(d, ensure_ascii=False).lower() for w in words)
        print(f"library: {LIB}\n\nVOICES")
        for n, d in load(VOICES).items():
            if hit({n: d}):
                print(f"  {n:16s} {d['lang']:3s} {d.get('description', '')}  — for: {d.get('use_for', '')}")
        print("\nTRACKS")
        for n, d in load(TRACKS).items():
            if hit({n: d}):
                print(f"  {n:22s} {d['seconds']:6.1f}s  {d.get('mood', ''):12s} [{d.get('tags', '')}]  {d.get('description', '')}")
        return

    if a.cmd == "add-voice":
        voices = load(VOICES)
        voices[a.name] = {"voice_id": a.id, "lang": a.lang, "model": a.model, "speed": a.speed,
                          "stability": a.stability, "similarity": a.similarity, "style": a.style,
                          "description": a.description, "use_for": a.use_for}
        save(VOICES, voices)
        print(f"voice {a.name} saved")
        return

    if a.cmd == "compose":
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        prompt = a.prompt
        if a.style:
            from styles import STYLES
            prompt = STYLES[a.style]
        os.makedirs(TRACK_DIR, exist_ok=True)
        dest = os.path.join(TRACK_DIR, f"{a.name}.mp3")
        print(f"composing {a.minutes} min (about {round(a.minutes * 800)} credits)…")
        compose_file(prompt, a.minutes * 60, dest)
        add_track(a.name, dest, seconds_of(dest), mood=a.mood, tags=a.tags,
                  description=a.description or (f"style {a.style}" if a.style else ""), prompt=prompt)
        print(f"track {a.name}: {dest} ({seconds_of(dest):.0f}s)")
        return

    if a.cmd == "import":
        os.makedirs(TRACK_DIR, exist_ok=True)
        ext = os.path.splitext(a.file)[1] or ".mp3"
        dest = os.path.join(TRACK_DIR, f"{a.name}{ext}")
        shutil.copy(os.path.expanduser(a.file), dest)
        add_track(a.name, dest, seconds_of(dest), mood=a.mood, tags=a.tags, description=a.description,
                  source=os.path.abspath(os.path.expanduser(a.file)))
        print(f"track {a.name} imported")
        return

    if a.cmd == "preview":
        t = track(a.name) or sys.exit(f"no track {a.name}")
        out = os.path.splitext(t["path"])[0] + ".preview.mp3"
        start = min(20.0, max(0.0, t["seconds"] / 4))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{start}", "-t", "30", "-i", t["path"],
                        "-af", "afade=t=in:d=1,afade=t=out:st=28:d=2", out], check=True)
        print(out)
        return

    if a.cmd == "remove":
        for path in (VOICES, TRACKS):
            d = load(path)
            if a.name in d:
                if path == TRACKS:
                    f = os.path.join(LIB, d[a.name]["file"])
                    if os.path.exists(f):
                        os.remove(f)
                d.pop(a.name)
                save(path, d)
                print(f"removed {a.name}")


if __name__ == "__main__":
    main()
