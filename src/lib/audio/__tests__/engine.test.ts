import { describe, it, expect } from "vitest";
import { AnalysisEngine } from "../engine";
import type { MicSession } from "../mic";

const SR = 48000;
const stub = { analyser: { fftSize: 2048 }, sampleRate: SR, onChunk: () => () => {} } as unknown as MicSession;

function tone(f: number, n: number, offset = 0): Float32Array {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = (i + offset) / SR;
    let s = 0;
    for (let h = 1; h <= 5; h++) s += Math.sin(2 * Math.PI * f * h * t) / h;
    b[i] = 0.2 * s;
  }
  return b;
}

describe("AnalysisEngine", () => {
  it("produces evenly spaced frames on the sample clock and records takes", () => {
    const e = new AnalysisEngine(stub);
    const total = 512 * 188; // ≈2.005 s, whole chunks
    const takeAt = 512 * 94;
    const audio = tone(196, total);
    for (let o = 0; o < total; o += 512) {
      if (o === takeAt) e.beginTake();
      e.onChunk(audio.subarray(o, o + 512));
    }
    const take = e.endTake()!;
    expect(e.elapsed).toBeCloseTo(total / SR, 6);
    // ~94 frames/s after the 2048-sample window fills.
    const dts = e.history.slice(1).map((f, i) => f.t - e.history[i].t);
    dts.forEach((d) => expect(d).toBeCloseTo(512 / SR, 6));
    const voiced = e.history.filter((f) => f.freq !== null);
    expect(voiced.length).toBeGreaterThan(170);
    voiced.forEach((f) => expect(Math.abs(1200 * Math.log2(f.freq! / 196))).toBeLessThan(5));
    expect(take.samples.length).toBe(total - takeAt);
    expect(take.startT).toBeCloseTo(takeAt / SR, 6);
    expect(take.frames.length).toBeGreaterThan(90);
    expect(e.recording).toBe(false);
  });

  it("caps take length", () => {
    const e = new AnalysisEngine(stub);
    e.beginTake(0.1);
    for (let i = 0; i < 40; i++) e.onChunk(tone(220, 512, i * 512));
    expect(e.endTake()!.samples.length).toBeLessThanOrEqual(Math.ceil((0.1 * SR) / 512) * 512);
  });
});
