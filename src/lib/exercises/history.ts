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

/** Local calendar date as YYYY-MM-DD. */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Consecutive days with practice, ending today (or yesterday, so a streak isn't lost before today's session). */
export function practiceStreak(dates: string[], today: string): number {
  const set = new Set(dates);
  const d = new Date(`${today}T12:00:00`);
  if (!set.has(today)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(localDate(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Number of distinct local calendar days with at least one saved result or practice entry in the last `days` days. */
export function practiceDays(results: { createdAt: string }[], days: number, now = new Date()): number {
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
