/**
 * Explicit, rule-based confidence for a measurement. Every result shown to
 * the user carries one of these levels and the reasons behind it.
 */
export type ConfidenceLevel = "high" | "medium" | "low" | "insufficient";

export interface Confidence {
  level: ConfidenceLevel;
  reasons: string[];
}

export interface ConfidenceInput {
  /** Seconds of clearly pitched voice used by the metric. */
  voicedSec: number;
  /** Minimum voiced seconds below which nothing is reported. */
  minVoicedSec: number;
  /** Voiced seconds for full confidence. */
  goodVoicedSec: number;
  medianClarity?: number | null;
  noiseFloorDbfs?: number | null;
  /** Fraction of samples at full scale during the take. */
  clippingRatio?: number | null;
}

const ORDER: ConfidenceLevel[] = ["insufficient", "low", "medium", "high"];
const cap = (cur: ConfidenceLevel, max: ConfidenceLevel) => (ORDER.indexOf(cur) > ORDER.indexOf(max) ? max : cur);

export function assessConfidence(i: ConfidenceInput): Confidence {
  if (i.voicedSec < i.minVoicedSec) {
    return { level: "insufficient", reasons: [`Only ${i.voicedSec.toFixed(1)} s of clear pitch was detected (need at least ${i.minVoicedSec} s).`] };
  }
  let level: ConfidenceLevel = "high";
  const reasons: string[] = [];

  if (i.voicedSec < i.goodVoicedSec) {
    level = cap(level, "medium");
    reasons.push(`Short sample (${i.voicedSec.toFixed(1)} s of clear pitch).`);
  }
  if (i.noiseFloorDbfs == null) {
    level = cap(level, "medium");
    reasons.push("Room noise hasn't been measured — run the equipment check.");
  } else if (i.noiseFloorDbfs >= -45) {
    level = cap(level, "low");
    reasons.push(`Noisy room (${i.noiseFloorDbfs.toFixed(0)} dBFS background).`);
  } else if (i.noiseFloorDbfs >= -60) {
    level = cap(level, "medium");
    reasons.push(`Some background noise (${i.noiseFloorDbfs.toFixed(0)} dBFS).`);
  }
  if (i.clippingRatio != null && i.clippingRatio > 0.001) {
    level = cap(level, "medium");
    reasons.push("Input was clipping; move back from the microphone.");
  }
  if (i.medianClarity != null && i.medianClarity < 0.93) {
    level = cap(level, "medium");
    reasons.push("Pitch was less clearly defined (breathy tone or background sound).");
  }
  if (reasons.length === 0) reasons.push("Clear signal, quiet room and enough data.");
  return { level, reasons };
}
