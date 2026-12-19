"use client";
import { useSyncExternalStore } from "react";
import { read, subscribe, write, KEYS, type EquipmentCheck } from "@/lib/storage/local-store";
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
