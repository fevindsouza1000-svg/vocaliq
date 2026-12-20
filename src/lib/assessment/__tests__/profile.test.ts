import { describe, it, expect } from "vitest";
import { buildProfile, comfortableNotes } from "../profile";
import { assessment, hold, match, trial } from "./fixtures";

describe("buildProfile", () => {
  it("summarises a strong singer with strengths and few focus areas", () => {
    const p = buildProfile(assessment());
    expect(p.pitchAccuracy.value!.meanAbsCents).toBe(7);
    expect(p.strengths.map((s) => s.area)).toEqual(expect.arrayContaining(["pitch-accuracy", "pitch-stability", "breath", "intonation", "tone-clarity", "vibrato"]));
    expect(p.focusAreas.length).toBe(0);
    expect(p.comfortableRange.value).toEqual({ lowMidi: 49, highMidi: 61, notesMeasured: 8 });
    expect(p.comfortableRange.confidence).toBe("medium"); // never "high" from one session
    expect(p.observedRange.value!.lowMidi).toBe(43);
  });

  it("prioritises measured weaknesses, highest first", () => {
    const a = assessment({
      match: match([trial(52, 50, false), trial(54, -45), trial(56, -60, false)], 52, "flat"),
      vowel: hold(null, { phonationSec: 4, stabilityCents: 28 }),
      notes: [hold(49, { stabilityCents: 30, meanOffsetCents: 45 })],
    });
    const p = buildProfile(a);
    expect(p.focusAreas[0].area).toBe("pitch-accuracy");
    expect(p.focusAreas[0].text).toContain("flat");
    const areas = p.focusAreas.map((f) => f.area);
    expect(areas).toEqual(expect.arrayContaining(["pitch-stability", "breath"]));
    // Priorities sorted descending.
    for (let i = 1; i < p.focusAreas.length; i++) expect(p.focusAreas[i - 1].priority).toBeGreaterThanOrEqual(p.focusAreas[i].priority);
    // Only 0 of the inaccurate notes were comfortable → no tessitura claimed.
    expect(p.comfortableRange.value).toBeNull();
    expect(p.comfortableRange.evidence).toContain("comfort criteria");
  });

  it("boosts areas that match the singer's goals", () => {
    const a = assessment({ vowel: hold(null, { phonationSec: 8, stabilityCents: 5 }) });
    const base = buildProfile(a).focusAreas.find((f) => f.area === "breath")!.priority;
    const withGoal = buildProfile(a, ["breath-control"]).focusAreas.find((f) => f.area === "breath")!.priority;
    expect(withGoal).toBeGreaterThan(base);
  });

  it("reports missing data instead of guessing", () => {
    const p = buildProfile(assessment({ speech: null, match: null, range: null, notes: [], song: null, vowel: null }));
    for (const k of ["speakingPitch", "pitchAccuracy", "observedRange", "comfortableRange", "intonation", "vibrato", "tone", "breath"] as const) {
      expect(p[k].value).toBeNull();
      expect(p[k].confidence).toBe("insufficient");
    }
    expect(p.registerTransitions.value).toBeNull();
    expect(p.agility.value).toBeNull();
  });

  it("never produces a voice classification", () => {
    const json = JSON.stringify(buildProfile(assessment())).toLowerCase();
    for (const word of ["tenor", "baritone", "bass", "alto", "soprano", "mezzo", "contralto"]) expect(json).not.toContain(word);
  });

  it("labels findings that rest on low-confidence data", () => {
    const low = { level: "low" as const, reasons: ["Noisy room"] };
    const a = assessment();
    a.vowel = { ...a.vowel!, confidence: low };
    const p = buildProfile(a);
    expect(p.strengths.find((s) => s.area === "breath")!.text).toContain("Low confidence");
    expect(p.strengths.find((s) => s.area === "pitch-accuracy")!.text).not.toContain("Low confidence");
  });

  it("caps tone confidence at medium (microphone-dependent)", () => {
    expect(buildProfile(assessment()).tone.confidence).toBe("medium");
  });
});

describe("comfortableNotes", () => {
  it("requires accuracy, steadiness, length and clarity", () => {
    const a = assessment({ match: null, notes: [hold(50), hold(55, { phonationSec: 1.5 }), hold(60, {}, 8)] });
    expect(comfortableNotes(a)).toEqual({ comfortable: [50], measured: 3 });
  });
});

describe("visible technique", () => {
  const visual = (confidence: "high" | "insufficient") => ({
    createdAt: "x", confidence, trackingQuality: confidence === "high" ? 0.95 : 0.2, vowels: [], headMovementDeg: 2, chinLiftDeg: 1, tensionIncrease: 0, mouthShift: 0.01, shoulderRise: 0.1, shoulderTilt: 1,
    observations: [
      { area: "articulation" as const, tone: "focus" as const, text: "AH and EE had a similar mouth opening." },
      { area: "posture" as const, tone: "good" as const, text: "Head stayed steady while singing." },
    ],
  });
  it("turns camera observations into findings", () => {
    const p = buildProfile(assessment({ visual: visual("high") }));
    expect(p.visibleTechnique.value!.observations).toHaveLength(2);
    expect(p.focusAreas.some((f) => f.area === "articulation")).toBe(true);
    expect(p.strengths.some((s) => s.area === "posture")).toBe(true);
  });
  it("reports nothing from unreliable tracking or a skipped step", () => {
    expect(buildProfile(assessment({ visual: visual("insufficient") })).visibleTechnique.value).toBeNull();
    const skipped = buildProfile(assessment({ skipped: ["visual"] }));
    expect(skipped.visibleTechnique.evidence).toContain("microphone-only");
  });

  it("turns a measured fast run into an agility item and focus area", () => {
    const conf = { level: "medium" as const, reasons: [] };
    const metrics = { notes: [], hits: 4, total: 9, hitRate: 4 / 9, meanAbsCents: 35, missed: 5, extra: 0, octaveOffset: 0, voicedSec: 3 };
    const base = assessment();
    const a = { ...base, agility: { id: "p1", exercise: "pattern" as const, createdAt: "2026-12-20T00:00:00Z", conditions: base.vowel!.conditions, confidence: conf, a4: 440, patternId: "five-note-run", startMidi: 50, tempo: 1, metrics } };
    const p = buildProfile(a);
    expect(p.agility.value).toEqual({ hitRate: 4 / 9, meanAbsCents: 35, patternId: "five-note-run" });
    expect(p.focusAreas.find((f) => f.area === "agility")?.priority).toBe(0.55);
  });
});
