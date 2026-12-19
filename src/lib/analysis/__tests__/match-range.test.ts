import { describe, it, expect } from "vitest";
import { analyseTrial, summariseMatch } from "../match";
import { analyseRange } from "../range";
import { assessConfidence } from "../confidence";
import { removeOctaveGlitches, voicedSegments } from "../segments";
import { frames, cents } from "./helpers";
import { midiToFreq } from "@/lib/audio/notes";

const A3 = midiToFreq(57);

describe("analyseTrial", () => {
  it("measures settle time after a scoop and the steady offset", () => {
    const f = frames(2.5, (t) => (t < 0.1 ? null : t < 0.35 ? cents(A3, -150 + 600 * (t - 0.1)) : cents(A3, 12)));
    const r = analyseTrial(f, 57, 0);
    expect(r.scored).toBe(true);
    expect(r.settled).toBe(true);
    // Voice starts at 0.1 s and is within ±50¢ from ≈0.27 s.
    expect(r.settleSec!).toBeGreaterThan(0.12);
    expect(r.settleSec!).toBeLessThan(0.25);
    expect(r.meanCents!).toBeCloseTo(12, 0);
    expect(r.withinTolPct!).toBeCloseTo(100, 0);
  });
  it("folds an octave and flags it", () => {
    const r = analyseTrial(frames(2, () => cents(A3 * 2, -5)), 57, 0);
    expect(r.octaveOffset).toBe(1);
    expect(r.meanCents!).toBeCloseTo(-5, 0);
  });
  it("does not score silence", () => {
    expect(analyseTrial(frames(2, () => null), 57, 0).scored).toBe(false);
  });
  it("marks a never-settling attempt", () => {
    const r = analyseTrial(frames(2, () => cents(A3, 80)), 57, 0);
    expect(r.settled).toBe(false);
    expect(r.meanAbsCents!).toBeCloseTo(80, 0);
  });
});

describe("summariseMatch", () => {
  const trial = (c: number) => analyseTrial(frames(2, () => cents(A3, c)), 57, 0);
  it("identifies a consistent flat tendency", () => {
    const s = summariseMatch([trial(-20), trial(-15), trial(-30), trial(5)])!;
    expect(s.tendency).toBe("flat");
    expect(s.scored).toBe(4);
  });
  it("reports no tendency when errors are mixed", () => {
    expect(summariseMatch([trial(-20), trial(20), trial(-15), trial(18)])!.tendency).toBe("none");
  });
  it("counts trials that never settled", () => {
    const s = summariseMatch([trial(0), trial(200), trial(-300)])!;
    expect(s.settledTrials).toBe(1);
  });
  it("returns null with nothing scored", () => {
    expect(summariseMatch([analyseTrial(frames(1, () => null), 57, 0)])).toBeNull();
  });
});

describe("analyseRange", () => {
  it("finds the extremes of a glide from A2 to A4", () => {
    const f = frames(8, (t) => (t < 4 ? cents(110, 2400 * (t / 4)) : cents(440, -2400 * ((t - 4) / 4))));
    const r = analyseRange(f)!;
    expect(Math.round(r.lowMidi)).toBe(45);
    expect(Math.round(r.highMidi)).toBe(69);
  });
  it("ignores isolated octave glitches", () => {
    const f = frames(4, (t) => (Math.abs(t - 2) < 0.006 ? 880 : 220));
    const r = analyseRange(f)!;
    expect(Math.round(r.highMidi)).toBe(57);
  });
  it("returns null without enough usable pitch", () => {
    expect(analyseRange(frames(1, () => 220))).toBeNull();
  });
});

describe("segments", () => {
  it("removes a single-frame octave error", () => {
    const f = frames(0.2, () => 220);
    f[8] = { ...f[8], freq: 440 };
    expect(removeOctaveGlitches(f)[8].freq).toBeNull();
  });
  it("splits on long gaps", () => {
    expect(voicedSegments(frames(2, (t) => (t > 0.8 && t < 1.2 ? null : 220)))).toHaveLength(2);
  });
});

describe("assessConfidence", () => {
  const base = { minVoicedSec: 1, goodVoicedSec: 3 };
  it("is insufficient below minimum data", () => {
    expect(assessConfidence({ ...base, voicedSec: 0.4, noiseFloorDbfs: -70 }).level).toBe("insufficient");
  });
  it("is high with a quiet room and enough data", () => {
    expect(assessConfidence({ ...base, voicedSec: 4, noiseFloorDbfs: -70, medianClarity: 0.98, clippingRatio: 0 }).level).toBe("high");
  });
  it("caps at medium when the room wasn't measured", () => {
    expect(assessConfidence({ ...base, voicedSec: 4 }).level).toBe("medium");
  });
  it("is low in a noisy room", () => {
    expect(assessConfidence({ ...base, voicedSec: 4, noiseFloorDbfs: -35 }).level).toBe("low");
  });
});

import { signed } from "@/lib/format";
describe("signed format", () => {
  it("never shows -0", () => {
    expect(signed(-0.2)).toBe("0");
    expect(signed(12.4)).toBe("+12");
    expect(signed(-3.46, 1)).toBe("−3.5");
  });
});
