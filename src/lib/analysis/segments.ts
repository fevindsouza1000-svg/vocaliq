/** Helpers to turn a raw F0 track into voiced segments and cents series. */
import type { PitchFrame } from "@/lib/audio/pitch";
import { median } from "./stats";

export type VoicedFrame = PitchFrame & { freq: number };

export interface Segment {
  start: number;
  end: number;
  frames: VoicedFrame[];
}

export function isVoiced(f: PitchFrame): f is VoicedFrame {
  return f.freq !== null;
}

/** Median time step between consecutive frames (seconds). */
export function frameStep(frames: PitchFrame[]): number {
  if (frames.length < 2) return 512 / 48000;
  const d: number[] = [];
  for (let i = 1; i < frames.length; i++) d.push(frames[i].t - frames[i - 1].t);
  return median(d);
}

/**
 * Groups voiced frames into continuous phonation segments. Unvoiced gaps no
 * longer than `maxGap` seconds (e.g. a consonant or a detector dropout) are bridged.
 */
export function voicedSegments(frames: PitchFrame[], maxGap = 0.12): Segment[] {
  const step = frameStep(frames);
  const segs: Segment[] = [];
  let cur: Segment | null = null;
  for (const f of frames) {
    if (!isVoiced(f)) continue;
    if (cur && f.t - cur.end <= maxGap + step * 0.5) {
      cur.frames.push(f);
      cur.end = f.t;
    } else {
      cur = { start: f.t, end: f.t, frames: [f] };
      segs.push(cur);
    }
  }
  return segs;
}

export function segmentDuration(s: Segment): number {
  return s.end - s.start;
}

export function voicedSeconds(frames: PitchFrame[]): number {
  return frames.filter(isVoiced).length * frameStep(frames);
}

export function centsTrack(frames: VoicedFrame[], refFreq: number): number[] {
  return frames.map((f) => 1200 * Math.log2(f.freq / refFreq));
}

/**
 * Removes single-frame octave errors: a voiced frame further than 600 cents
 * from the median of its voiced neighbours is marked unvoiced. Genuine fast
 * leaps survive because their neighbours move with them.
 */
export function removeOctaveGlitches(frames: PitchFrame[], radius = 4): PitchFrame[] {
  return frames.map((f, i) => {
    if (f.freq === null) return f;
    const neigh: number[] = [];
    for (let j = Math.max(0, i - radius); j <= Math.min(frames.length - 1, i + radius); j++) {
      const g = frames[j].freq;
      if (j !== i && g !== null) neigh.push(g);
    }
    if (neigh.length < 2) return f;
    const m = median(neigh);
    return Math.abs(1200 * Math.log2(f.freq / m)) > 600 ? { ...f, freq: null } : f;
  });
}

/** Folds a cents series by whole octaves so its median lies within ±600 cents. Returns the octave shift removed. */
export function foldOctaves(cents: number[]): { cents: number[]; octaves: number } {
  if (cents.length === 0) return { cents, octaves: 0 };
  const k = Math.round(median(cents) / 1200);
  return { cents: k === 0 ? cents : cents.map((c) => c - 1200 * k), octaves: k };
}
