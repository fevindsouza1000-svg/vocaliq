"use client";
import { useSyncExternalStore } from "react";
import { cloudState, type CloudState } from "@/lib/cloud/sync";

const SERVER: CloudState = { configured: false, session: null, status: "signed-out", lastSync: null, error: null, consentedAt: null };

export function useCloud(): CloudState {
  return useSyncExternalStore(cloudState.subscribe, cloudState.get, () => SERVER);
}
