/**
 * Local-first persistence.
 *
 * All user data lives in this browser's localStorage under versioned keys
 * unless the user later opts in to cloud sync (Supabase, planned). The
 * Repository shape here is what a cloud adapter must implement too.
 *
 * Components read through `useStoredValue` (useSyncExternalStore) so every
 * tab and component stays consistent; server render sees `undefined`.
 */
import type { UserProfile } from "@/lib/profile/types";
import type { ExerciseResult } from "@/lib/exercises/types";
import type { AssessmentRecord } from "@/lib/assessment/types";

const PREFIX = "vocaliq:v1:";
const CHANGE_EVENT = "vocaliq:storage";

export const KEYS = {
  profile: `${PREFIX}profile`,
  equipment: `${PREFIX}equipment`,
  results: `${PREFIX}results`,
  assessments: `${PREFIX}assessments`,
  practice: `${PREFIX}practice`,
  coach: `${PREFIX}coach`,
} as const;

export interface StoredCoachReply {
  assessmentId: string;
  createdAt: string;
  servedBy: string;
  response: import("@/lib/coach/schema").CoachResponse;
}

/** One completed routine item. */
export interface PracticeEntry {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  exerciseId: string;
  seconds: number;
  completedAt: string;
}

export const MAX_ASSESSMENTS = 50;

/** Oldest results are dropped beyond this many. */
export const MAX_RESULTS = 500;

export type StoreKey = (typeof KEYS)[keyof typeof KEYS];

/** Result of the most recent equipment (mic/camera) check. */
export interface EquipmentCheck {
  micLabel: string | null;
  noiseFloorDbfs: number | null;
  noiseClass: "quiet" | "moderate" | "noisy" | null;
  sampleRate: number | null;
  cameraOk: boolean | null;
  cameraResolution: string | null;
  checkedAt: string;
}

interface Schema {
  [KEYS.profile]: UserProfile;
  [KEYS.equipment]: EquipmentCheck;
  [KEYS.results]: ExerciseResult[];
  [KEYS.assessments]: AssessmentRecord[];
  [KEYS.practice]: PracticeEntry[];
  [KEYS.coach]: StoredCoachReply;
}

const cache = new Map<string, { raw: string | null; value: unknown }>();

function available(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

export function read<K extends keyof Schema>(key: K): Schema[K] | null {
  if (!available()) return null;
  const raw = window.localStorage.getItem(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as Schema[K] | null;
  let value: Schema[K] | null = null;
  if (raw) {
    try {
      value = JSON.parse(raw) as Schema[K];
    } catch {
      value = null;
    }
  }
  cache.set(key, { raw, value });
  return value;
}

export function write<K extends keyof Schema>(key: K, value: Schema[K]): void {
  if (!available()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }));
}

export function remove(key: StoreKey): void {
  if (!available()) return;
  window.localStorage.removeItem(key);
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }));
}

/** Deletes every VocalIQ key from this browser. */
export function clearAll(): void {
  if (!available()) return;
  Object.keys(window.localStorage)
    .filter((k) => k.startsWith("vocaliq:"))
    .forEach((k) => window.localStorage.removeItem(k));
  cache.clear();
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: "*" }));
}

export function subscribe(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = () => cb();
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onStorage);
  };
}
