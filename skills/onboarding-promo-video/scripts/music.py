#!/usr/bin/env python3
"""An original background track, synthesised with numpy (no licensing to clear).

Uplifting corporate feel: C - G - Am - F at 96 BPM. Warm detuned pads, a
plucked eighth-note arpeggio, a round bass, and soft drums that enter after
the intro and leave before the end. A synthetic room reverb glues it together.

    python3 music.py <seconds> out.wav [corporate|calm|upbeat]

Styles: corporate (the default: 96 BPM, soft drums in the middle), calm (80 BPM,
no drums, slower plucks: for a serene product), upbeat (112 BPM, brighter, a
busier beat: for a lively consumer app).
"""
import sys, wave
import numpy as np

SR = 48000
STYLE = sys.argv[3] if len(sys.argv) > 3 else "corporate"
STYLES = {
    #            bpm  pads   pluck  bass  kick  hat    drums  arp-pattern
    "corporate": (96, 0.055, 0.05, 0.16, 0.22, 0.010, True, [0, 1, 2, 3, 2, 1, 2, 3]),
    "calm":      (80, 0.065, 0.04, 0.12, 0.00, 0.000, False, [0, 2, 1, 3, 0, 2, 1, 3]),
    "upbeat":    (112, 0.045, 0.06, 0.18, 0.26, 0.016, True, [0, 1, 2, 3, 3, 2, 1, 2]),
}
if STYLE not in STYLES:
    sys.exit(f"unknown style {STYLE}: {', '.join(STYLES)}")
BPM, G_PAD, G_PLUCK, G_BASS, G_KICK, G_HAT, DRUMS, PATTERN = STYLES[STYLE]
BEAT = 60 / BPM
BAR = 4 * BEAT
length = float(sys.argv[1]) if len(sys.argv) > 1 else 180.0
out_path = sys.argv[2] if len(sys.argv) > 2 else "music.wav"
N = int(length * SR)
rng = np.random.default_rng(7)

def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)

# Chords as MIDI notes: root for the bass, then the voicing.
PROG = [
    (36, [60, 64, 67, 72]),   # C
    (43, [59, 62, 67, 71]),   # G
    (45, [60, 64, 69, 72]),   # Am
    (41, [60, 65, 69, 72]),   # F
]

L = np.zeros(N, dtype=np.float32)
R = np.zeros(N, dtype=np.float32)

def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    if i >= N:
        return
    j = min(N, i + len(sig))
    buf[i:j] += (sig[: j - i] * gain).astype(np.float32)

def env_adsr(n, a, d, s, r):
    t = np.arange(n) / SR
    total = n / SR
    e = np.ones(n) * s
    e[t < a] = t[t < a] / a
    dm = (t >= a) & (t < a + d)
    e[dm] = 1 - (1 - s) * (t[dm] - a) / d
    rel = t > total - r
    e[rel] *= np.clip((total - t[rel]) / r, 0, 1)
    return e

def pad_voice(f, dur, detune):
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for k, amp in ((1, 1.0), (2, 0.35), (3, 0.18), (4, 0.08)):
        sig += amp * np.sin(2 * np.pi * f * k * (1 + detune) * t + rng.uniform(0, 6.28))
    return sig * env_adsr(n, 0.9, 0.6, 0.75, 1.2)

def pluck(f, dur=0.9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 9)
           + 0.25 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 14))
    return sig * np.exp(-t * 4.5) * np.minimum(1, t / 0.004)

def bass(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    return sig * env_adsr(n, 0.01, 0.25, 0.6, 0.15)

def kick():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = 110 * np.exp(-t * 18) + 45
    phase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(phase) * np.exp(-t * 9)

def hat():
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    noise = np.diff(np.concatenate([[0], noise]))  # crude high-pass
    return noise * np.exp(-t * 60)

bars = int(np.ceil(length / BAR))
drums_from, drums_until = 4, bars - 3
for b in range(bars):
    t0 = b * BAR
    root, chord = PROG[b % 4]
    # Pads, a bar long with overlap so chords blend.
    for k, m in enumerate(chord):
        v = pad_voice(hz(m), BAR + 1.0, detune=0.0)
        add(L, t0, v, G_PAD)
        add(R, t0, pad_voice(hz(m), BAR + 1.0, detune=0.003), G_PAD)
    # Arpeggio, eighth notes, up and down the voicing an octave higher.
    if b >= 1 and b < bars - 1:
        pattern = PATTERN
        for i, p in enumerate(pattern):
            note = pluck(hz(chord[p] + 12))
            pan = 0.35 + 0.3 * (i % 2)
            add(L, t0 + i * BEAT / 2, note, G_PLUCK * (1 - pan) * 2)
            add(R, t0 + i * BEAT / 2, note, G_PLUCK * pan * 2)
    # Bass on beats 1 and 3, and a pickup on the "and" of 4.
    if b >= 2 and b < bars - 1:
        for beat, dur in ((0, 1.6), (2, 1.2), (3.5, 0.45)):
            s = bass(hz(root), dur * BEAT)
            add(L, t0 + beat * BEAT, s, G_BASS)
            add(R, t0 + beat * BEAT, s, G_BASS)
    # Drums.
    if DRUMS and drums_from <= b < drums_until:
        for beat in range(4):
            k = kick()
            add(L, t0 + beat * BEAT, k, G_KICK)
            add(R, t0 + beat * BEAT, k, G_KICK)
            h = hat()
            add(L, t0 + (beat + 0.5) * BEAT, h, G_HAT)
            add(R, t0 + (beat + 0.5) * BEAT, h, G_HAT * 1.4)

# Room reverb: convolution with a decaying-noise impulse, per channel.
def reverb(x, seconds=2.2, mix=0.28, seed=0):
    n_ir = int(seconds * SR)
    t = np.arange(n_ir) / SR
    ir = np.random.default_rng(seed).standard_normal(n_ir) * np.exp(-t * 3.2)
    ir[: int(0.012 * SR)] = 0
    ir /= np.sqrt(np.sum(ir ** 2))
    size = 1 << int(np.ceil(np.log2(len(x) + n_ir)))
    wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]
    return (1 - mix) * x + mix * wet.astype(np.float32)

L = reverb(L, seed=1)
R = reverb(R, seed=2)

# Warm it up: a gentle low-pass above ~7 kHz so nothing hisses under a voice.
def lowpass(x, cutoff=7000.0, width=3000.0):
    size = 1 << int(np.ceil(np.log2(len(x))))
    spec = np.fft.rfft(x, size)
    f = np.fft.rfftfreq(size, 1 / SR)
    gain = np.clip(1 - (f - cutoff) / width, 0.02, 1)
    return np.fft.irfft(spec * gain, size)[: len(x)].astype(np.float32)

L = lowpass(L)
R = lowpass(R)

# Fades and level.
fade_in, fade_out = int(1.5 * SR), int(4.0 * SR)
ramp = np.ones(N)
ramp[:fade_in] = np.linspace(0, 1, fade_in)
ramp[-fade_out:] = np.linspace(1, 0, fade_out) ** 1.5
L *= ramp
R *= ramp
peak = max(np.max(np.abs(L)), np.max(np.abs(R)))
L, R = L / peak * 0.89, R / peak * 0.89

pcm = (np.stack([L, R], axis=1) * 32767).astype(np.int16)
with wave.open(out_path, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(f"wrote {out_path}: {length:.1f}s, {STYLE}, {bars} bars at {BPM} BPM")
