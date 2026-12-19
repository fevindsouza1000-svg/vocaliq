/**
 * Compares two assessments, separating likely real change from variation
 * caused by setup differences, low confidence or normal session-to-session
 * noise. Thresholds are explicit "smallest meaningful change" values; they are
 * conservative starting points to be refined with real repeat-test data.
 */
import type { ConfidenceLevel } from "@/lib/analysis/confidence";
import type { AssessmentRecord } from "@/lib/assessment/types";
import type { ProfileItem, VocalProfile } from "@/lib/assessment/profile";

export type Verdict = "improved" | "declined" | "no-clear-change" | "not-comparable";

export interface ComparisonRow {
  key: string;
  name: string;
  unit: string;
  before: number | null;
  after: number | null;
  delta: number | null;
  verdict: Verdict;
  reason: string;
}

interface MetricDef {
  key: string;
  name: string;
  unit: string;
  better: "lower" | "higher";
  /** Smallest change treated as meaningful. */
  minChange: number;
  /** Microphone-dependent metrics need the same microphone to compare. */
  micSensitive?: boolean;
  get: (p: VocalProfile) => ProfileItem<unknown> & { num: number | null };
}

const wrap = <T,>(it: ProfileItem<T>, f: (v: T) => number) => ({ ...it, num: it.value === null ? null : f(it.value) });

export const METRICS: MetricDef[] = [
  { key: "pitch", name: "Pitch-matching error", unit: "¢", better: "lower", minChange: 5, get: (p) => wrap(p.pitchAccuracy, (v) => v.meanAbsCents) },
  { key: "stability", name: "Held-note wander", unit: "¢", better: "lower", minChange: 3, get: (p) => wrap(p.pitchStability, (v) => v.cents) },
  { key: "intonation", name: "Song intonation", unit: "¢", better: "lower", minChange: 5, get: (p) => wrap(p.intonation, (v) => v.medianAbsDeviationCents) },
  { key: "hold", name: "Comfortable hold", unit: "s", better: "higher", minChange: 2, get: (p) => wrap(p.breath, (v) => v.phonationSec) },
  { key: "span", name: "Observed range", unit: "semitones", better: "higher", minChange: 2, get: (p) => wrap(p.observedRange, (v) => v.highMidi - v.lowMidi) },
  { key: "comfort", name: "Comfortable range", unit: "semitones", better: "higher", minChange: 2, get: (p) => wrap(p.comfortableRange, (v) => v.highMidi - v.lowMidi) },
  { key: "hnr", name: "Tone harmonicity", unit: "dB", better: "higher", minChange: 3, micSensitive: true, get: (p) => wrap(p.tone, (v) => v.hnrDb) },
];

const OK: ConfidenceLevel[] = ["medium", "high"];

export function compareAssessments(a: AssessmentRecord, b: AssessmentRecord): { rows: ComparisonRow[]; setupChanged: boolean; notes: string[] } {
  const notes: string[] = [];
  const micChanged = a.micLabel !== b.micLabel;
  const roomChanged = a.noiseClass !== b.noiseClass;
  if (micChanged) notes.push(`Different microphone (${a.micLabel ?? "unknown"} → ${b.micLabel ?? "unknown"}).`);
  if (roomChanged) notes.push(`Different room noise (${a.noiseClass ?? "not measured"} → ${b.noiseClass ?? "not measured"}).`);
  const rows = METRICS.map((m): ComparisonRow => {
    const pa = a.profile ? m.get(a.profile) : null;
    const pb = b.profile ? m.get(b.profile) : null;
    const before = pa?.num ?? null;
    const after = pb?.num ?? null;
    const base = { key: m.key, name: m.name, unit: m.unit, before, after, delta: before !== null && after !== null ? after - before : null };
    if (before === null || after === null) return { ...base, verdict: "not-comparable", reason: "Not measured in one or both assessments." };
    if (!OK.includes(pa!.confidence) || !OK.includes(pb!.confidence)) return { ...base, verdict: "not-comparable", reason: "Low confidence in at least one measurement." };
    if (m.micSensitive && micChanged) return { ...base, verdict: "not-comparable", reason: "Tone depends on the microphone, which changed." };
    if (roomChanged) return { ...base, verdict: "not-comparable", reason: "Room noise differed between the assessments." };
    const d = base.delta!;
    if (Math.abs(d) < m.minChange) return { ...base, verdict: "no-clear-change", reason: `Change smaller than ${m.minChange} ${m.unit}, within normal session-to-session variation.` };
    const improved = m.better === "lower" ? d < 0 : d > 0;
    return { ...base, verdict: improved ? "improved" : "declined", reason: micChanged ? "Larger than normal variation, but the microphone changed — treat with some caution." : "Larger than normal variation, with the same setup." };
  });
  return { rows, setupChanged: micChanged || roomChanged, notes };
}
