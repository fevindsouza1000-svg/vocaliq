import { describe, it, expect } from "vitest";
import { PitchTracker, gateForNoiseFloor, medianFreq } from "../pitch";
import { nearestNote } from "../notes";

const SR = 48000;
const N = 2048;

/** Voice-like test signal: fundamental + decaying harmonics + optional noise. */
function voiced(f0: number, { noise = 0, amp = 0.3, phase = 0 } = {}): Float32Array {
  const out = new Float32Array(N);
  let seed = 12345;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let s = 0;
    for (let h = 1; h <= 6; h++) s += Math.sin(2 * Math.PI * f0 * h * t + phase * h) / h;
    out[i] = amp * 0.5 * s + noise * rand();
  }
  return out;
}

describe("PitchTracker", () => {
  const tracker = new PitchTracker(N);
  it.each([82.41, 110, 196, 261.63, 440, 659.25, 987.77])("detects %f Hz within 5 cents", (f) => {
    const r = tracker.analyse(voiced(f), SR, 0);
    expect(r.freq).not.toBeNull();
    expect(Math.abs(1200 * Math.log2(r.freq! / f))).toBeLessThan(5);
  });
  it("names the detected note", () => {
    const r = tracker.analyse(voiced(220), SR, 0);
    expect(nearestNote(r.freq!).name).toBe("A3");
  });
  it("tolerates moderate noise", () => {
    const r = tracker.analyse(voiced(330, { noise: 0.02 }), SR, 0);
    expect(r.freq).not.toBeNull();
    expect(Math.abs(1200 * Math.log2(r.freq! / 330))).toBeLessThan(10);
  });
  it("rejects silence", () => {
    expect(tracker.analyse(new Float32Array(N), SR, 0).freq).toBeNull();
  });
  it("rejects broadband noise instead of guessing", () => {
    const noise = voiced(1, { amp: 0, noise: 0.3 });
    expect(tracker.analyse(noise, SR, 0).freq).toBeNull();
  });
  it("median smooths out a glitch frame", () => {
    const frames = [220, 221, 440, 219, 220].map((f, i) => ({ t: i, freq: f, clarity: 1, rms: 0.1 }));
    expect(medianFreq(frames)).toBe(220);
    expect(medianFreq([{ t: 0, freq: null, clarity: 0, rms: 0 }])).toBeNull();
  });
});

describe("PitchTracker — real-microphone conditions", () => {
  const tracker = new PitchTracker(N);
  it("detects a quiet voice (~-45 dBFS, typical laptop mic with auto-gain off)", () => {
    const r = tracker.analyse(voiced(196, { amp: 0.012 }), SR, 0);
    expect(r.rms).toBeLessThan(0.01); // would have been gated as silence before
    expect(r.freq).not.toBeNull();
    expect(Math.abs(1200 * Math.log2(r.freq! / 196))).toBeLessThan(5);
  });
  it("detects a breathy voice (noise ~10 dB below the voice)", () => {
    const r = tracker.analyse(voiced(262, { amp: 0.3, noise: 0.05 }), SR, 0);
    expect(r.freq).not.toBeNull();
    expect(Math.abs(1200 * Math.log2(r.freq! / 262))).toBeLessThan(15);
  });
  it("still rejects quiet broadband noise", () => {
    expect(tracker.analyse(voiced(1, { amp: 0, noise: 0.01 }), SR, 0).freq).toBeNull();
  });
});

describe("gateForNoiseFloor", () => {
  it("sits 6 dB above the measured room, within -66…-50 dBFS", () => {
    expect(20 * Math.log10(gateForNoiseFloor(-60))).toBeCloseTo(-54, 5);
    expect(gateForNoiseFloor(-90)).toBe(0.0005);
    expect(gateForNoiseFloor(-30)).toBe(0.003);
    expect(gateForNoiseFloor(null)).toBe(0.001);
  });
  it("keeps a steady room hum from being shown as a sung note", () => {
    // 100 Hz hum with harmonics at about -55 dBFS RMS: tonal, so clarity alone would pass it.
    const hum = new Float32Array(N);
    for (let i = 0; i < N; i++) hum[i] = 0.0025 * (Math.sin((2 * Math.PI * 100 * i) / SR) + 0.5 * Math.sin((2 * Math.PI * 200 * i) / SR));
    const rmsDb = 20 * Math.log10(Math.sqrt(hum.reduce((a, v) => a + v * v, 0) / N));
    expect(new PitchTracker(N, { minRms: 0.0005 }).analyse(hum, SR, 0).freq).not.toBeNull();
    expect(new PitchTracker(N, { minRms: gateForNoiseFloor(rmsDb) }).analyse(hum, SR, 0).freq).toBeNull();
  });
});
