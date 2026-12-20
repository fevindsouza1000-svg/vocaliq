import { describe, it, expect } from "vitest";
import { conditionsDiffer, practiceDays, practiceStreak, localDate } from "../history";
import { interpretMatch, interpretSustain, interpretRange } from "../interpret";
import { joinSamples } from "../build";
import type { ExerciseResult, RecordingConditions } from "../types";

const cond = (p: Partial<RecordingConditions> = {}): RecordingConditions => ({ micLabel: "USB", sampleRate: 48000, noiseFloorDbfs: -65, noiseClass: "quiet", clippingRatio: 0, ...p });

describe("history", () => {
  it("flags mic or noise-class changes only", () => {
    expect(conditionsDiffer(cond(), cond({ noiseFloorDbfs: -62 }))).toBe(false);
    expect(conditionsDiffer(cond(), cond({ micLabel: "Laptop" }))).toBe(true);
    expect(conditionsDiffer(cond(), cond({ noiseClass: "noisy" }))).toBe(true);
  });
  it("counts distinct practice days in a window", () => {
    const now = new Date(2026, 11, 19, 20);
    const mk = (d: Date) => ({ createdAt: d.toISOString() }) as ExerciseResult;
    const rs = [mk(new Date(2026, 11, 19, 9)), mk(new Date(2026, 11, 19, 10)), mk(new Date(2026, 11, 17)), mk(new Date(2026, 11, 1))];
    expect(practiceDays(rs, 7, now)).toBe(2);
    expect(practiceDays(rs, 30, now)).toBe(3);
  });
});

describe("practiceStreak", () => {
  it("counts consecutive days ending today or yesterday", () => {
    expect(practiceStreak(["2026-12-17", "2026-12-18", "2026-12-19"], "2026-12-19")).toBe(3);
    expect(practiceStreak(["2026-12-17", "2026-12-18"], "2026-12-19")).toBe(2);
    expect(practiceStreak(["2026-12-15", "2026-12-18"], "2026-12-19")).toBe(1);
    expect(practiceStreak([], "2026-12-19")).toBe(0);
    expect(practiceStreak(["2026-11-30", "2026-12-01"], "2026-12-01")).toBe(2);
  });
  it("formats local dates", () => {
    expect(localDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("interpret", () => {
  it("describes accuracy and a flat tendency", () => {
    const o = interpretMatch({ trials: 5, scored: 5, meanAbsCents: 28, meanSignedCents: -22, tendency: "flat", medianSettleSec: 0.7, settledTrials: 5, withinTolPct: 50, octaveTrials: 0 });
    expect(o.some((x) => x.text.includes("flat"))).toBe(true);
    expect(o.some((x) => x.text.includes("slid"))).toBe(true);
  });
  it("doesn't praise settling when most notes never settled", () => {
    const o = interpretMatch({ trials: 5, scored: 5, meanAbsCents: 262, meanSignedCents: -180, tendency: "none", medianSettleSec: 0.01, settledTrials: 1, withinTolPct: 20, octaveTrials: 0 });
    expect(o.some((x) => x.text.includes("landed on notes"))).toBe(false);
    expect(o.some((x) => x.text.includes("never settled"))).toBe(true);
  });
  it("calls a straight tone a valid choice and never claims to measure breath", () => {
    const o = interpretSustain({
      phonationSec: 8, voicedSec: 8, meanFreq: 220, nearestNote: "A3", targetMidi: null, meanOffsetCents: null, meanAbsOffsetCents: null,
      octaveOffset: 0, driftCentsPerSec: 0, stabilityCents: 4, vibrato: { detected: false, rateHz: null, extentCents: null, regularity: null, cycles: 0 }, medianClarity: 0.97, coreStart: 0.3, coreEnd: 7.8,
    });
    expect(o.some((x) => x.text.includes("valid stylistic choice"))).toBe(true);
    expect(o[0].text).toContain("only an indicator");
  });
  it("frames range as observed, not a voice type", () => {
    const o = interpretRange({ lowFreq: 110, highFreq: 440, lowMidi: 45, highMidi: 69, spanSemitones: 24, usableSec: 5 });
    expect(o[0].text).toContain("A2");
    expect(o[1].text).toContain("isn't a voice type");
  });
});

describe("joinSamples", () => {
  it("inserts silence between parts", () => {
    const j = joinSamples([new Float32Array([1, 1]), new Float32Array([2])], 4, 0.5);
    expect(Array.from(j)).toEqual([1, 1, 0, 0, 2]);
  });
});

import { interpretTone } from "../interpret";
describe("interpretTone", () => {
  const base = { brightnessHz: 1200, ringDb: -20, h1h2Db: 4, hnrDb: 22, levelSdDb: 1, framesUsed: 100 };
  it("describes indicators without diagnosing", () => {
    const o = interpretTone(base).map((x) => x.text).join(" ");
    expect(o).toContain("Clear");
    expect(o).toContain("Balanced");
    expect(o).not.toMatch(/nodule|damage|disorder|unhealthy/i);
  });
  it("doesn't report a number when the ring band is empty", () => {
    const o = interpretTone({ ...base, ringDb: -96 }).map((x) => x.text).join(" ");
    expect(o).toContain("no measurable energy");
    expect(o).not.toContain("-96");
  });
  it("flags breath/noise and pressed patterns cautiously", () => {
    const o = interpretTone({ ...base, hnrDb: 9, h1h2Db: -3 }).map((x) => x.text).join(" ");
    expect(o).toContain("style choice");
    expect(o).toContain("firmer");
    expect(o).toContain("weak predictor");
  });
});

import { previousDay } from "@/hooks/useToday";
describe("previousDay", () => {
  it("crosses month and year boundaries", () => {
    expect(previousDay("2026-03-01")).toBe("2026-02-28");
    expect(previousDay("2027-01-01")).toBe("2026-12-31");
  });
});

import { SOURCES } from "@/lib/evidence/sources";
describe("evidence-backed wording", () => {
  const summary = (meanAbsCents: number) => ({ trials: 5, scored: 5, meanAbsCents, meanSignedCents: 0, tendency: "none" as const, medianSettleSec: 0.2, settledTrials: 5, withinTolPct: 80, octaveTrials: 0 });
  it("uses research thresholds for pitch accuracy and cites them", () => {
    const at = (c: number) => interpretMatch(summary(c))[0];
    expect(at(8).text).toContain("10-cent");
    expect(at(22).tone).toBe("good");
    expect(at(40).tone).toBe("ok");
    expect(at(60).text).toContain("50-cent");
    for (const c of [8, 22, 40, 60]) expect(at(c).sources!.length).toBeGreaterThan(0);
  });
  it("only cites sources that exist in the registry", () => {
    const all = [
      ...interpretMatch(summary(60)),
      ...interpretTone({ brightnessHz: 1200, ringDb: -20, h1h2Db: 12, hnrDb: 9, levelSdDb: 4, framesUsed: 50 }),
    ];
    for (const o of all) for (const id of o.sources ?? []) expect(SOURCES[id], id).toBeTruthy();
  });
});
