/**
 * Saved exercise results. Only derived metrics are stored — never audio.
 * Each result carries the recording conditions so Progress can separate real
 * change from changes in microphone or room.
 */
import type { Confidence } from "@/lib/analysis/confidence";
import type { SustainMetrics } from "@/lib/analysis/sustain";
import type { MatchSummary, TrialMetrics } from "@/lib/analysis/match";
import type { RangeMetrics } from "@/lib/analysis/range";
import type { ToneMetrics } from "@/lib/analysis/tone";
import type { PatternMetrics } from "@/lib/analysis/sequence";

export type ExerciseId = "pitch-match" | "sustain" | "range" | "pattern";

export interface RecordingConditions {
  micLabel: string | null;
  sampleRate: number;
  noiseFloorDbfs: number | null;
  noiseClass: "quiet" | "moderate" | "noisy" | null;
  clippingRatio: number;
}

/** The singer's own judgement of a saved result — real-world validation data. */
export interface ResultFeedback {
  verdict: "right" | "off";
  reason?: FeedbackReason;
  at: string;
}
export type FeedbackReason = "wrong-note" | "missed-notes" | "not-heard" | "heard-noise" | "score-too-harsh" | "score-too-kind" | "other";
export const FEEDBACK_REASONS: { id: FeedbackReason; label: string }[] = [
  { id: "wrong-note", label: "Showed the wrong note" },
  { id: "missed-notes", label: "Missed notes I sang" },
  { id: "not-heard", label: "Didn't hear me" },
  { id: "heard-noise", label: "Picked up noise, not me" },
  { id: "score-too-harsh", label: "Score too harsh" },
  { id: "score-too-kind", label: "Score too kind" },
  { id: "other", label: "Something else" },
];

interface BaseResult {
  id: string;
  feedback?: ResultFeedback;
  createdAt: string;
  conditions: RecordingConditions;
  confidence: Confidence;
  a4: number;
}

export interface PitchMatchResult extends BaseResult {
  exercise: "pitch-match";
  summary: MatchSummary;
  trials: TrialMetrics[];
}

export interface SustainResult extends BaseResult {
  exercise: "sustain";
  metrics: SustainMetrics;
  /** Absent on results saved before tone analysis existed. */
  tone?: ToneMetrics | null;
}

export interface RangeResult extends BaseResult {
  exercise: "range";
  metrics: RangeMetrics;
}

export interface PatternResult extends BaseResult {
  exercise: "pattern";
  patternId: string;
  startMidi: number;
  tempo: number;
  metrics: PatternMetrics;
}

export type ExerciseResult = PitchMatchResult | SustainResult | RangeResult | PatternResult;
