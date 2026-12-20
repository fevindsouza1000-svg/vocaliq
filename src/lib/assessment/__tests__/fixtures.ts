import type { AssessmentRecord } from "../types";
import type { PitchMatchResult, RangeResult, SustainResult, RecordingConditions } from "@/lib/exercises/types";
import type { TrialMetrics } from "@/lib/analysis/match";
import type { Confidence } from "@/lib/analysis/confidence";
import { midiToFreq } from "@/lib/audio/notes";

export const COND: RecordingConditions = { micLabel: "USB", sampleRate: 48000, noiseFloorDbfs: -66, noiseClass: "quiet", clippingRatio: 0 };
export const HIGH: Confidence = { level: "high", reasons: [] };

export function hold(targetMidi: number | null, o: Partial<SustainResult["metrics"]> = {}, hnr = 22): SustainResult {
  const f = midiToFreq(targetMidi ?? 57);
  return {
    id: "h" + targetMidi, exercise: "sustain", createdAt: "2026-12-19T10:00:00Z", conditions: COND, confidence: HIGH, a4: 440,
    metrics: { phonationSec: 6, voicedSec: 6, meanFreq: f, nearestNote: "A3", targetMidi, meanOffsetCents: targetMidi === null ? null : 5, meanAbsOffsetCents: targetMidi === null ? null : 8,
      octaveOffset: 0, driftCentsPerSec: 0, stabilityCents: 6, vibrato: { detected: true, rateHz: 5.6, extentCents: 30, regularity: 0.08, cycles: 20 }, medianClarity: 0.97, coreStart: 0.3, coreEnd: 5.8, ...o },
    tone: { brightnessHz: 1200, ringDb: -18, h1h2Db: 4, hnrDb: hnr, levelSdDb: 1, framesUsed: 100 },
  };
}

export function trial(targetMidi: number, meanCents: number, settled = true): TrialMetrics {
  return { targetMidi, voicedSec: 2, scored: true, settled, settleSec: settled ? 0.2 : null, meanCents, meanAbsCents: Math.abs(meanCents), withinTolPct: Math.abs(meanCents) <= 25 ? 90 : 20, octaveOffset: 0 };
}

export function match(trials: TrialMetrics[], meanAbs: number, tendency: "sharp" | "flat" | "none" = "none"): PitchMatchResult {
  return { id: "m", exercise: "pitch-match", createdAt: "2026-12-19T10:00:00Z", conditions: COND, confidence: HIGH, a4: 440, trials,
    summary: { trials: trials.length, scored: trials.length, meanAbsCents: meanAbs, meanSignedCents: tendency === "flat" ? -meanAbs : 0, tendency, medianSettleSec: 0.2, settledTrials: trials.length, withinTolPct: 80, octaveTrials: 0 } };
}

export function range(lo: number, hi: number): RangeResult {
  return { id: "r", exercise: "range", createdAt: "2026-12-19T10:00:00Z", conditions: COND, confidence: HIGH, a4: 440,
    metrics: { lowFreq: midiToFreq(lo), highFreq: midiToFreq(hi), lowMidi: lo, highMidi: hi, spanSemitones: hi - lo, usableSec: 6 } };
}

export function assessment(o: Partial<AssessmentRecord> = {}): AssessmentRecord {
  return {
    id: "a1", startedAt: "2026-12-19T10:00:00Z", completedAt: "2026-12-19T10:20:00Z", a4: 440, saMidi: null, notation: "western",
    micLabel: "USB", noiseFloorDbfs: -66, noiseClass: "quiet",
    speech: { metrics: { medianFreq: 120, medianMidi: 46.8, lowMidi: 44, highMidi: 50, voicedSec: 6 }, confidence: HIGH },
    vowel: hold(null, { phonationSec: 16, stabilityCents: 5 }),
    match: match([trial(52, 5), trial(54, 8), trial(56, -6), trial(57, 10), trial(50, 4)], 7),
    range: range(43, 67),
    notes: [hold(49), hold(55), hold(61)],
    song: { metrics: { heldNotes: 12, medianAbsDeviationCents: 9, meanDeviationCents: 2, withinNoteSdCents: 10, lowMidi: 50, highMidi: 62, voicedSec: 30 }, confidence: HIGH },
    skipped: [],
    profile: null,
    ...o,
  };
}
