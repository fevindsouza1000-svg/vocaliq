"use client";
import { useSyncExternalStore } from "react";
import { read, subscribe, write, KEYS, MAX_RESULTS, MAX_ASSESSMENTS, type EquipmentCheck, type PracticeEntry, type StoredCoachReply } from "@/lib/storage/local-store";
import type { AssessmentRecord } from "@/lib/assessment/types";
import type { ExerciseResult } from "@/lib/exercises/types";
import type { UserProfile } from "@/lib/profile/types";

/**
 * `undefined` = not yet hydrated (server render / first paint),
 * `null` = hydrated, nothing stored.
 */
export function useProfile(): UserProfile | null | undefined {
  return useSyncExternalStore(subscribe, () => read(KEYS.profile), () => undefined);
}

export function useEquipmentCheck(): EquipmentCheck | null | undefined {
  return useSyncExternalStore(subscribe, () => read(KEYS.equipment), () => undefined);
}

export function saveProfile(p: Omit<UserProfile, "updatedAt">): void {
  write(KEYS.profile, { ...p, updatedAt: new Date().toISOString() });
}

export function updateProfile(patch: Partial<UserProfile>): void {
  const cur = read(KEYS.profile);
  if (!cur) return;
  write(KEYS.profile, { ...cur, ...patch, updatedAt: new Date().toISOString() });
}

export function saveEquipmentCheck(patch: Partial<EquipmentCheck>): void {
  const cur = read(KEYS.equipment);
  const base: EquipmentCheck = cur ?? {
    micLabel: null,
    noiseFloorDbfs: null,
    noiseClass: null,
    sampleRate: null,
    cameraOk: null,
    cameraResolution: null,
    checkedAt: new Date().toISOString(),
  };
  write(KEYS.equipment, { ...base, ...patch, checkedAt: new Date().toISOString() });
}

const EMPTY: ExerciseResult[] = [];

/** Saved exercise results, newest last. `undefined` until hydrated. */
export function useResults(): ExerciseResult[] | undefined {
  return useSyncExternalStore(subscribe, () => read(KEYS.results) ?? EMPTY, () => undefined);
}

export function addResult(r: ExerciseResult): void {
  const cur = read(KEYS.results) ?? [];
  write(KEYS.results, [...cur, r].slice(-MAX_RESULTS));
}

export function setResultFeedback(id: string, feedback: ExerciseResult["feedback"]): void {
  const cur = read(KEYS.results) ?? [];
  write(KEYS.results, cur.map((r) => (r.id === id ? { ...r, feedback } : r)));
}

export function deleteResult(id: string): void {
  const cur = read(KEYS.results) ?? [];
  write(KEYS.results, cur.filter((r) => r.id !== id));
}

const NO_ASSESSMENTS: AssessmentRecord[] = [];

/** Saved assessments, oldest first. `undefined` until hydrated. */
export function useAssessments(): AssessmentRecord[] | undefined {
  return useSyncExternalStore(subscribe, () => read(KEYS.assessments) ?? NO_ASSESSMENTS, () => undefined);
}

export function saveAssessment(a: AssessmentRecord): void {
  const cur = (read(KEYS.assessments) ?? []).filter((x) => x.id !== a.id);
  write(KEYS.assessments, [...cur, a].slice(-MAX_ASSESSMENTS));
}

export function deleteAssessment(id: string): void {
  write(KEYS.assessments, (read(KEYS.assessments) ?? []).filter((x) => x.id !== id));
}

const NO_PRACTICE: PracticeEntry[] = [];

export function usePractice(): PracticeEntry[] | undefined {
  return useSyncExternalStore(subscribe, () => read(KEYS.practice) ?? NO_PRACTICE, () => undefined);
}

export function logPractice(e: PracticeEntry): void {
  const cur = (read(KEYS.practice) ?? []).filter((x) => !(x.date === e.date && x.exerciseId === e.exerciseId));
  write(KEYS.practice, [...cur, e].slice(-3000));
}

export function unlogPractice(date: string, exerciseId: string): void {
  write(KEYS.practice, (read(KEYS.practice) ?? []).filter((x) => !(x.date === date && x.exerciseId === exerciseId)));
}

export function useCoachReply(): StoredCoachReply | null | undefined {
  return useSyncExternalStore(subscribe, () => read(KEYS.coach), () => undefined);
}

export function saveCoachReply(r: StoredCoachReply): void {
  write(KEYS.coach, r);
}
