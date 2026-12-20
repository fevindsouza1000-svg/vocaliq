"""Writes test-results/pattern-g3.wav: the five-note scale G3 A3 B3 C4 D4 C4 B3 A3 G3 at 0.6 s per
note, then 0.8 s of silence, repeated. Fake microphone input for scripts/e2e-patterns.cjs."""
import wave, struct, math, os
os.makedirs("test-results", exist_ok=True)
sr = 48000
steps = [0, 2, 4, 5, 7, 5, 4, 2, 0]
w = wave.open("test-results/pattern-g3.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
frames = bytearray(); ph = 0.0
for rep in range(10):
    for s in steps:
        f = 440 * 2 ** ((55 + s - 69) / 12)
        n = int(0.6 * sr)
        for i in range(n):
            env = min(1, i / 600, (n - i) / 600)
            ph += 2 * math.pi * f / sr
            v = sum(math.sin(ph * h) / h for h in range(1, 7)) * 0.25 * env
            frames += struct.pack("<h", int(v * 32000))
    frames += b"\x00\x00" * int(0.8 * sr)
w.writeframes(bytes(frames)); w.close()
