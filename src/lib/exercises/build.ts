import { clippingRatio } from "@/lib/audio/level";
import type { EquipmentCheck } from "@/lib/storage/local-store";
import type { RecordingConditions } from "./types";

export function recordingConditions(samples: Float32Array, sampleRate: number, micLabel: string | null, equipment: EquipmentCheck | null | undefined): RecordingConditions {
  return {
    micLabel,
    sampleRate,
    noiseFloorDbfs: equipment?.noiseFloorDbfs ?? null,
    noiseClass: equipment?.noiseClass ?? null,
    clippingRatio: samples.length ? clippingRatio(samples) : 0,
  };
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Concatenate several takes' audio for one playback, with short silences between. */
export function joinSamples(parts: Float32Array[], sampleRate: number, gapSec = 0.25): Float32Array {
  const gap = Math.round(gapSec * sampleRate);
  const total = parts.reduce((n, p) => n + p.length, 0) + gap * Math.max(0, parts.length - 1);
  const out = new Float32Array(total);
  let o = 0;
  parts.forEach((p, i) => {
    out.set(p, o);
    o += p.length + (i < parts.length - 1 ? gap : 0);
  });
  return out;
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
