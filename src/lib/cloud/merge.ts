/** Merging local (this browser) and cloud copies of a user's data. Pure; tested. */
import type { UserProfile } from "@/lib/profile/types";
import type { AssessmentRecord } from "@/lib/assessment/types";
import type { ExerciseResult } from "@/lib/exercises/types";
import type { PracticeEntry } from "@/lib/storage/local-store";

export interface Snapshot {
  profile: UserProfile | null;
  assessments: AssessmentRecord[];
  results: ExerciseResult[];
  practice: PracticeEntry[];
}

function unionBy<T>(a: T[], b: T[], key: (x: T) => string, order: (x: T) => string): T[] {
  const m = new Map<string, T>();
  for (const x of b) m.set(key(x), x);
  for (const x of a) m.set(key(x), x); // local wins on identical keys
  return [...m.values()].sort((x, y) => order(x).localeCompare(order(y)));
}

export function mergeSnapshots(local: Snapshot, remote: Snapshot): Snapshot {
  const profile =
    local.profile && remote.profile ? (local.profile.updatedAt >= remote.profile.updatedAt ? local.profile : remote.profile) : (local.profile ?? remote.profile);
  return {
    profile,
    assessments: unionBy(local.assessments, remote.assessments, (x) => x.id, (x) => x.startedAt || ""),
    results: unionBy(local.results, remote.results, (x) => x.id, (x) => x.createdAt),
    practice: unionBy(local.practice, remote.practice, (x) => `${x.date}|${x.exerciseId}`, (x) => x.completedAt),
  };
}

/** Coarse client description for analytics (no IP, no full user agent). */
export function clientInfo(ua: string): { browser: string; os: string; app: string } {
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Other";
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Other";
  return { browser, os, app: "1.0" };
}

export const CONSENT_VERSION = "2026-12-20";
