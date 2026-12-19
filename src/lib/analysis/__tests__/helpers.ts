import type { PitchFrame } from "@/lib/audio/pitch";

export const DT = 512 / 48000;

/** Builds an F0 track from a function of time (null = unvoiced). */
export function frames(dur: number, fn: (t: number) => number | null, clarity = 0.98, t0 = 0): PitchFrame[] {
  const out: PitchFrame[] = [];
  for (let t = t0; t < t0 + dur; t += DT) {
    const f = fn(t);
    out.push({ t, freq: f, clarity: f === null ? 0 : clarity, rms: f === null ? 0 : 0.1 });
  }
  return out;
}

export const cents = (base: number, c: number) => base * Math.pow(2, c / 1200);

/** Deterministic pseudo-random in [-1, 1]. */
export function rng(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
}
