import { describe, it, expect } from "vitest";
import { analyseTone, hnrFromClarity } from "../tone";
import { trackPitch } from "@/lib/audio/pitch";
import { rng } from "./helpers";

const SR = 48000;

/** Harmonic tone with per-harmonic amplitudes plus optional white noise. */
function voice(f0: number, amps: (h: number) => number, { noise = 0, sec = 2 } = {}): Float32Array {
  const n = Math.round(SR * sec);
  const out = new Float32Array(n);
  const r = rng(3);
  const H = Math.floor(8000 / f0);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let h = 1; h <= H; h++) s += amps(h) * Math.sin((2 * Math.PI * f0 * h * i) / SR);
    out[i] = 0.1 * s + noise * r();
  }
  return out;
}

function tone(buf: Float32Array) {
  return analyseTone(buf, SR, trackPitch(buf, SR))!;
}

describe("analyseTone", () => {
  it("measures H1–H2 from harmonic amplitudes", () => {
    const m = tone(voice(200, (h) => 1 / h));
    expect(m.h1h2Db).toBeGreaterThan(5);
    expect(m.h1h2Db).toBeLessThan(7); // 20·log10(2) = 6.02
    const pressed = tone(voice(200, (h) => (h === 2 ? 1.4 : 1 / h)));
    expect(pressed.h1h2Db).toBeLessThan(0);
  });

  it("brightness and ring rise with more high-frequency energy", () => {
    const dark = tone(voice(220, (h) => 1 / (h * h)));
    const bright = tone(voice(220, (h) => 1 / h));
    const ring = tone(voice(220, (h) => (h * 220 >= 2000 && h * 220 <= 4000 ? 0.5 : 1 / h)));
    expect(bright.brightnessHz).toBeGreaterThan(dark.brightnessHz);
    expect(bright.ringDb).toBeGreaterThan(dark.ringDb);
    expect(ring.ringDb).toBeGreaterThan(bright.ringDb + 6);
  });

  it("harmonicity falls as noise is added", () => {
    const clean = tone(voice(220, (h) => 1 / h));
    const noisy = tone(voice(220, (h) => 1 / h, { noise: 0.02 }));
    expect(clean.hnrDb).toBeGreaterThan(noisy.hnrDb);
  });

  it("reports steady loudness for a steady tone", () => {
    expect(tone(voice(220, (h) => 1 / h)).levelSdDb).toBeLessThan(0.5);
  });

  it("returns null without enough voiced frames", () => {
    const silent = new Float32Array(SR);
    expect(analyseTone(silent, SR, trackPitch(silent, SR))).toBeNull();
  });

  it("respects the take start time when locating windows", () => {
    const buf = voice(220, (h) => 1 / h);
    const frames = trackPitch(buf, SR).map((f) => ({ ...f, t: f.t + 10 }));
    expect(analyseTone(buf, SR, frames, { startT: 10 })!.framesUsed).toBeGreaterThan(10);
  });

  it("converts clarity to HNR", () => {
    expect(hnrFromClarity(0.5)).toBeCloseTo(0, 6);
    expect(hnrFromClarity(0.99)).toBeCloseTo(19.96, 1);
  });
});
