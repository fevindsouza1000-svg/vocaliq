/** A completed (or partial) guided assessment. Stores metrics only — never audio. */
import type { Confidence } from "@/lib/analysis/confidence";
import type { SpeechMetrics } from "@/lib/analysis/speech";
import type { SongMetrics } from "@/lib/analysis/song";
import type { PitchMatchResult, RangeResult, SustainResult, PatternResult } from "@/lib/exercises/types";
import type { VocalProfile } from "./profile";
import type { VisualSummary } from "@/lib/camera/analysis";

export type AssessmentStepId = "intro" | "room" | "speaking" | "vowel" | "match" | "range" | "notes" | "agility" | "song" | "visual" | "done";

export interface AssessmentRecord {
  id: string;
  startedAt: string;
  completedAt: string | null;
  a4: number;
  saMidi: number | null;
  notation: "western" | "sargam";
  micLabel: string | null;
  noiseFloorDbfs: number | null;
  noiseClass: "quiet" | "moderate" | "noisy" | null;
  speech: { metrics: SpeechMetrics; confidence: Confidence } | null;
  vowel: SustainResult | null;
  match: PitchMatchResult | null;
  range: RangeResult | null;
  notes: SustainResult[];
  /** Agility pattern (optional; absent on older assessments). */
  agility?: PatternResult | null;
  song: { metrics: SongMetrics; confidence: Confidence } | null;
  /** Optional camera step (Phase 3). */
  visual?: VisualSummary | null;
  skipped: AssessmentStepId[];
  profile: VocalProfile | null;
}
