"""Writes test-results/voice220.wav: A3 (220 Hz) with 5.5 Hz / ±15 cent vibrato and 6 harmonics.
Used as Chromium's fake microphone input for the E2E smoke test."""
import wave, struct, math, os
os.makedirs("test-results", exist_ok=True)
sr, dur = 48000, 12
w = wave.open("test-results/voice220.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
frames = bytearray(); ph = 0.0
for i in range(sr * dur):
    t = i / sr
    f = 220 * 2 ** ((15 * math.sin(2 * math.pi * 5.5 * t)) / 1200)
    ph += 2 * math.pi * f / sr
    s = sum(math.sin(ph * h) / h for h in range(1, 7)) * 0.25
    frames += struct.pack("<h", int(max(-1, min(1, s)) * 32000))
w.writeframes(bytes(frames)); w.close()
