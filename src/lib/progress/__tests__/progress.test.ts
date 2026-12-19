import { describe, it, expect } from "vitest";
import { compareAssessments } from "../compare";
import { weeklyBuckets, monthlyBuckets } from "../aggregate";
import { buildProfile } from "@/lib/assessment/profile";
import { assessment, match, trial, hold } from "@/lib/assessment/__tests__/fixtures";
import type { AssessmentRecord } from "@/lib/assessment/types";

const withProfile = (a: AssessmentRecord) => ({ ...a, profile: buildProfile(a) });
const before = withProfile(assessment({ match: match([trial(52, 30), trial(54, 28), trial(56, 32)], 30), vowel: hold(null, { phonationSec: 8, stabilityCents: 10 }) }));
const row = (r: ReturnType<typeof compareAssessments>, key: string) => r.rows.find((x) => x.key === key)!;

describe("compareAssessments", () => {
  it("calls a large change with the same setup an improvement", () => {
    const after = withProfile(assessment({ id: "a2", match: match([trial(52, 12), trial(54, 10), trial(56, 14)], 12), vowel: hold(null, { phonationSec: 13, stabilityCents: 9 }) }));
    const r = compareAssessments(before, after);
    expect(row(r, "pitch").verdict).toBe("improved");
    expect(row(r, "pitch").delta).toBe(-18);
    expect(row(r, "hold").verdict).toBe("improved");
    expect(row(r, "stability").verdict).toBe("no-clear-change"); // 1¢ < 3¢ threshold
    expect(r.setupChanged).toBe(false);
  });
  it("detects decline", () => {
    const after = withProfile(assessment({ id: "a2", match: match([trial(52, 45), trial(54, 40), trial(56, 50)], 45), vowel: hold(null, { phonationSec: 8, stabilityCents: 10 }) }));
    expect(row(compareAssessments(before, after), "pitch").verdict).toBe("declined");
  });
  it("refuses to compare across a room change or low confidence", () => {
    const noisy = withProfile(assessment({ id: "a2", noiseClass: "noisy", match: match([trial(52, 5)], 5) }));
    const r = compareAssessments(before, noisy);
    expect(row(r, "pitch").verdict).toBe("not-comparable");
    expect(r.notes.join(" ")).toContain("room noise");
  });
  it("tone needs the same microphone; other metrics are compared with a caution", () => {
    const other = withProfile(assessment({ id: "a2", micLabel: "Laptop", match: match([trial(52, 10), trial(54, 10), trial(56, 10)], 10) }));
    const r = compareAssessments(before, other);
    expect(row(r, "hnr").verdict).toBe("not-comparable");
    expect(row(r, "pitch").verdict).toBe("improved");
    expect(row(r, "pitch").reason).toContain("microphone changed");
  });
  it("marks metrics missing from one assessment", () => {
    const noSong = withProfile(assessment({ id: "a2", song: null }));
    expect(row(compareAssessments(before, noSong), "intonation").verdict).toBe("not-comparable");
  });
});

describe("practice buckets", () => {
  const e = (date: string, min: number) => ({ date, exerciseId: "x" + min, seconds: min * 60, completedAt: date });
  const entries = [e("2026-12-14", 10), e("2026-12-16", 5), e("2026-12-18", 20), e("2026-12-08", 15), e("2026-11-20", 30)];
  it("groups by Monday-start week", () => {
    const w = weeklyBuckets(entries, "2026-12-19", 3);
    expect(w.map((b) => b.start)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
    expect(w[2]).toMatchObject({ minutes: 35, days: 3 });
    expect(w[1]).toMatchObject({ minutes: 15, days: 1 });
  });
  it("groups by month", () => {
    const m = monthlyBuckets(entries, "2026-12-19", 2);
    expect(m.map((b) => b.minutes)).toEqual([30, 50]);
  });
});
