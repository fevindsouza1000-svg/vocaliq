import { describe, it, expect } from "vitest";
import { EMPTY_ANSWERS, feedbackAsText, hasContent, matchFeedback } from "../feedback";
import type { ExerciseResult } from "@/lib/exercises/types";

const base = { id: "r1", createdAt: "2026-12-20T10:00:00Z", a4: 440, conditions: { micLabel: "Built-in", sampleRate: 48000, noiseFloorDbfs: -60, noiseClass: "quiet" as const, clippingRatio: 0 }, confidence: { level: "medium" as const, reasons: [] } };

describe("tester feedback", () => {
  it("sends only verdicts with context — no scores, mic names or audio", () => {
    const rs = [
      { ...base, exercise: "range", metrics: {} } as unknown as ExerciseResult,
      { ...base, id: "r2", exercise: "pattern", metrics: {}, feedback: { verdict: "off", reason: "missed-notes", at: "2026-12-20T10:01:00Z" } } as unknown as ExerciseResult,
    ];
    const m = matchFeedback(rs);
    expect(m).toEqual([{ exercise: "pattern", verdict: "off", reason: "missed-notes", confidence: "medium", noise: "quiet", savedAt: "2026-12-20T10:00:00Z" }]);
    expect(JSON.stringify(m)).not.toContain("Built-in");
  });
  it("needs at least one answer or a device report", () => {
    expect(hasContent(EMPTY_ANSWERS, "  ")).toBe(false);
    expect(hasContent({ ...EMPTY_ANSWERS, headphones: "yes" }, "")).toBe(true);
    expect(hasContent(EMPTY_ANSWERS, "Mic: pass")).toBe(true);
  });
  it("copies answers as plain text", () => {
    const t = feedbackAsText({ ...EMPTY_ANSWERS, device: "Pixel 8, Chrome", broken: "froze" }, "Mic: pass");
    expect(t).toBe("device: Pixel 8, Chrome\nbroken: froze\n\nDevice check:\nMic: pass");
  });
});
