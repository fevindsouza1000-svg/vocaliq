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

interface BaseResult {
  id: string;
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
