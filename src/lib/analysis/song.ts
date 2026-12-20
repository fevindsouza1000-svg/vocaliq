/**
 * Intonation on held notes within free singing.
 *
 * There is no reference melody, so we cannot say whether the right notes were
 * sung. We can measure, for each held note (≥300 ms of stable pitch), how far
 * its centre sits from the nearest note of the grid — 12-tone equal
 * temperament relative to A4, or relative to the singer's Sa — and how steady
 * it is. Expressive bends, blue notes and shruti are legitimate reasons to
 * deviate; the UI says so.
 */
import type { PitchFrame } from "@/lib/audio/pitch";
import { freqToMidi, midiToFreq, DEFAULT_A4 } from "@/lib/audio/notes";
import { mean, median, percentile, sd } from "./stats";
import { frameStep, isVoiced, removeOctaveGlitches, voicedSegments, type VoicedFrame } from "./segments";

export interface SongMetrics {
  heldNotes: number;
  /** Median |deviation| of held-note centres from the nearest grid note, cents. */
  medianAbsDeviationCents: number;
  /** Mean signed deviation (sharp > 0). */
  meanDeviationCents: number;
  /** Mean within-note pitch SD, cents. */
  withinNoteSdCents: number;
  /** 5th–95th percentile of sung pitch (fractional MIDI). */
  lowMidi: number;
  highMidi: number;
  voicedSec: number;
}

export const SONG_MIN_VOICED_SEC = 5;
const NOTE_MIN_SEC = 0.3;
const SPLIT_CENTS = 70;

export function heldNotes(frames: PitchFrame[], opts: { minSec?: number; splitCents?: number } = {}): VoicedFrame[][] {
  const minSec = opts.minSec ?? NOTE_MIN_SEC;
  const split = opts.splitCents ?? SPLIT_CENTS;
  const notes: VoicedFrame[][] = [];
  for (const seg of voicedSegments(removeOctaveGlitches(frames), 0.06)) {
    let cur: VoicedFrame[] = [];
    let ref = 0;
    for (const f of seg.frames) {
      const c = 1200 * Math.log2(f.freq);
      if (cur.length && Math.abs(c - ref) > split) {
        notes.push(cur);
        cur = [];
      }
      cur.push(f);
      // Reference = median of the note so far (robust to vibrato).
      ref = median(cur.slice(-25).map((x) => 1200 * Math.log2(x.freq)));
    }
    notes.push(cur);
  }
  return notes.filter((n) => n.length > 1 && n[n.length - 1].t - n[0].t >= minSec);
}

export function analyseSong(frames: PitchFrame[], opts: { a4?: number; saMidi?: number | null } = {}): SongMetrics | null {
  const a4 = opts.a4 ?? DEFAULT_A4;
  const voiced = frames.filter(isVoiced);
  const voicedSec = voiced.length * frameStep(frames);
  if (voicedSec < SONG_MIN_VOICED_SEC) return null;
  const notes = heldNotes(frames);
  if (notes.length < 3) return null;

  // Grid reference: Sa (any tuning) or A4-based equal temperament.
  const ref = opts.saMidi != null ? midiToFreq(opts.saMidi, a4) : a4;
  const devs: number[] = [];
  const sds: number[] = [];
  for (const n of notes) {
    const trimmed = n.filter((f) => f.t >= n[0].t + 0.08 && f.t <= n[n.length - 1].t - 0.08);
    const use = trimmed.length >= 5 ? trimmed : n;
    const c = use.map((f) => 1200 * Math.log2(f.freq / ref));
    const centre = median(c);
    devs.push(centre - 100 * Math.round(centre / 100));
    sds.push(sd(c));
  }
  const ms = voiced.map((f) => freqToMidi(f.freq, a4));
  return {
    heldNotes: notes.length,
    medianAbsDeviationCents: median(devs.map(Math.abs)),
    meanDeviationCents: mean(devs),
    withinNoteSdCents: mean(sds),
    lowMidi: percentile(ms, 5),
    highMidi: percentile(ms, 95),
    voicedSec,
  };
}
