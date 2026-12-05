#!/usr/bin/env python3
"""Check a finished video before handing it over.

    python3 qa.py out/<format>/<name>-<lang>.mp4

Prints duration, size and integrated loudness, lists sudden transients in the
audio (pops, clicks, the noise bursts TTS sometimes leaves after a sentence),
and writes <video>.sheet.png: one frame every few seconds, to read for
subtitle overlap, untranslated text and anyone's personal data on screen.
"""
import json, os, subprocess, sys, wave
import numpy as np

v = sys.argv[1]
SR = 48000
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", v], capture_output=True, text=True).stdout)
print(f"{v}: {dur:.1f}s, {os.path.getsize(v) / 1e6:.1f} MB")
meter = subprocess.run(["ffmpeg", "-hide_banner", "-i", v, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
if "I:" in meter:
    print("loudness:", meter.rsplit("I:", 1)[1].split("LUFS")[0].strip(), "LUFS")

wav = v + ".qa.wav"
subprocess.run(["nice", "ffmpeg", "-y", "-loglevel", "error", "-i", v, "-vn", "-ac", "1", "-ar", str(SR), wav], check=True)
with wave.open(wav) as w:
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
os.remove(wav)


def movavg(a, n):
    c = np.concatenate([[0], np.cumsum(a, dtype=np.float64)])
    o = (c[n:] - c[:-n]) / n
    return np.pad(o, (n // 2, len(a) - len(o) - n // 2), mode="edge")


d2 = np.diff(x, 2) ** 2
r = np.sqrt(movavg(d2, 480)) / (np.sqrt(movavg(d2, SR)) + 1e-4)
events = []
for i in np.where(r > 8)[0]:
    if not events or i - events[-1] > SR * 0.3:
        events.append(i)
print(f"transients: {len(events)}" + ("" if not events else " at " + ", ".join(f"{i / SR:.1f}s" for i in events[:20])))

step = max(4, round(dur / 24))
sheet = v + ".sheet.png"
subprocess.run(["nice", "ffmpeg", "-y", "-loglevel", "error", "-i", v, "-vf", f"fps=1/{step},scale=480:-1,tile=4x6",
                "-frames:v", "1", sheet], check=True)
print(f"contact sheet: {sheet} (one frame every {step}s)")
