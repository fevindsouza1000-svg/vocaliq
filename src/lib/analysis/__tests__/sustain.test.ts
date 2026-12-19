import { describe, it, expect } from "vitest";
import { analyseSustain } from "../sustain";
import { analyseVibrato } from "../vibrato";
import { frames, cents, rng } from "./helpers";
import { trackPitch } from "@/lib/audio/pitch";

describe("analyseSustain", () => {
  it("measures a 5.5 Hz ±40¢ vibrato on A3 against its target", () => {
    const f = frames(5, (t) => cents(220, 40 * Math.sin(2 * Math.PI * 5.5 * t)));
    const m = analyseSustain(f, { targetMidi: 57 })!;
    expect(m.vibrato.detected).toBe(true);
    expect(m.vibrato.rateHz!).toBeGreaterThan(5.2);
    expect(m.vibrato.rateHz!).toBeLessThan(5.8);
    expect(m.vibrato.extentCents!).toBeGreaterThan(34);
    expect(m.vibrato.extentCents!).toBeLessThan(46);
    expect(Math.abs(m.meanOffsetCents!)).toBeLessThan(5);
    expect(m.stabilityCents).toBeLessThan(5);
    expect(Math.abs(m.driftCentsPerSec)).toBeLessThan(3);
    expect(m.nearestNote).toBe("A3");
    expect(m.phonationSec).toBeGreaterThan(4.9);
  });

  it("reports a straight tone with small jitter as no vibrato", () => {
    const r = rng();
    const f = frames(4, () => cents(330, 2 * r()));
    const m = analyseSustain(f)!;
    expect(m.vibrato.detected).toBe(false);
    expect(m.stabilityCents).toBeLessThan(3);
  });

  it("detects flat drift and a sharp offset", () => {
    const f = frames(5, (t) => cents(220, 30 - 10 * t));
    const m = analyseSustain(f, { targetMidi: 57 })!;
    expect(m.driftCentsPerSec).toBeGreaterThan(-11);
    expect(m.driftCentsPerSec).toBeLessThan(-9);
    expect(m.meanOffsetCents!).toBeGreaterThan(0);
  });

  it("measures slow unintended wander as instability", () => {
    const f = frames(6, (t) => cents(196, 25 * Math.sin(2 * Math.PI * 0.4 * t)));
    const m = analyseSustain(f)!;
    expect(m.stabilityCents).toBeGreaterThan(10);
    expect(m.vibrato.detected).toBe(false);
  });

  it("uses the longest phonation and bridges short dropouts", () => {
    const f = frames(6, (t) => (t > 2 && t < 2.05 ? null : t > 4.5 ? null : 220));
    expect(analyseSustain(f)!.phonationSec).toBeGreaterThan(4.3);
  });

  it("folds an octave-displaced note and flags it", () => {
    const m = analyseSustain(frames(3, () => 440), { targetMidi: 57 })!;
    expect(m.octaveOffset).toBe(1);
    expect(Math.abs(m.meanOffsetCents!)).toBeLessThan(1);
  });

  it("returns null when there is not enough phonation", () => {
    expect(analyseSustain(frames(0.6, () => 220))).toBeNull();
    expect(analyseSustain(frames(3, () => null))).toBeNull();
  });

  it("works end-to-end from audio samples", () => {
    const sr = 48000;
    const n = sr * 4;
    const buf = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const f0 = cents(220, 30 * Math.sin(2 * Math.PI * 6 * (i / sr)));
      ph += (2 * Math.PI * f0) / sr;
      let s = 0;
      for (let h = 1; h <= 6; h++) s += Math.sin(ph * h) / h;
      buf[i] = 0.15 * s;
    }
    const m = analyseSustain(trackPitch(buf, sr), { targetMidi: 57 })!;
    expect(m.vibrato.detected).toBe(true);
    expect(m.vibrato.rateHz!).toBeGreaterThan(5.6);
    expect(m.vibrato.rateHz!).toBeLessThan(6.4);
    expect(m.vibrato.extentCents!).toBeGreaterThan(24);
    expect(m.vibrato.extentCents!).toBeLessThan(36);
  });
});

describe("analyseVibrato", () => {
  it("needs enough signal", () => {
    expect(analyseVibrato([1, -1, 1], 0.01).detected).toBe(false);
  });
});
