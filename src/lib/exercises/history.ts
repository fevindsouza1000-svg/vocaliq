/** Pure helpers over saved results, used by Progress and My Voice. */
import type { ExerciseId, ExerciseResult, RecordingConditions } from "./types";

/** True when the microphone or room-noise class differs — a change in setup, not necessarily in the voice. */
export function conditionsDiffer(a: RecordingConditions, b: RecordingConditions): boolean {
  return a.micLabel !== b.micLabel || a.noiseClass !== b.noiseClass;
}

export function byExercise<T extends ExerciseId>(results: ExerciseResult[], id: T): Extract<ExerciseResult, { exercise: T }>[] {
  return results.filter((r): r is Extract<ExerciseResult, { exercise: T }> => r.exercise === id);
}

export function latest(results: ExerciseResult[], id: ExerciseId): ExerciseResult | undefined {
  const list = results.filter((r) => r.exercise === id);
  return list[list.length - 1];
}

/** Number of distinct local calendar days with at least one saved result in the last `days` days. */
export function practiceDays(results: ExerciseResult[], days: number, now = new Date()): number {
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (days - 1));
  const set = new Set<string>();
  for (const r of results) {
    const d = new Date(r.createdAt);
    if (d >= cutoff && d <= now) set.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
  }
  return set.size;
}
