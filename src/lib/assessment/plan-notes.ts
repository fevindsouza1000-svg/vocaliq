import type { AssessmentRecord } from "./types";

/**
 * Target notes for the "held notes across your range" step: low, middle and
 * high points inside the range the singer has just shown us — never beyond it.
 */
export function acrossRangeTargets(a: Pick<AssessmentRecord, "range" | "vowel">): number[] {
  if (a.range) {
    const lo = a.range.metrics.lowMidi;
    const hi = a.range.metrics.highMidi;
    const span = hi - lo;
    if (span >= 6) return [...new Set([0.2, 0.5, 0.8].map((f) => Math.round(lo + f * span)))];
  }
  if (a.vowel) {
    const c = Math.round(Math.log2(a.vowel.metrics.meanFreq / a.vowel.a4) * 12 + 69);
    return [c - 4, c, c + 4];
  }
  return [];
}
