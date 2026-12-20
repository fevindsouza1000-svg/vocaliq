/**
 * Melodic-pattern analysis (scales, arpeggios, runs, alankars).
 *
 * Sung notes are segmented from the pitch track, then aligned to the target
 * pattern with a global (Needleman–Wunsch-style) alignment that tolerates
 * missed and extra notes and a whole-octave transposition. Each target note
 * gets a cents error, or "missed". Tempo is not scored — only which notes
 * were sung, in order, and how accurately.
 */
import type { PitchFrame } from "@/lib/audio/pitch";
import { freqToMidi, DEFAULT_A4 } from "@/lib/audio/notes";
import { mean, median } from "./stats";
import { frameStep, isVoiced } from "./segments";
import { heldNotes } from "./song";

export interface SungNote {
  midi: number; // fractional
  start: number;
  end: number;
}

export interface NoteResult {
  targetMidi: number;
  sungMidi: number | null;
  /** Signed error in cents after removing any whole-octave shift; null if missed. */
  cents: number | null;
  hit: boolean;
}

export interface PatternMetrics {
  notes: NoteResult[];
  hits: number;
  total: number;
  hitRate: number;
  /** Mean |cents| over sung (matched) notes. */
  meanAbsCents: number | null;
  missed: number;
  extra: number;
  octaveOffset: number;
  voicedSec: number;
}

/** Within this error a sung note counts as the target (half a semitone — the research inaccuracy criterion). */
export const HIT_CENTS = 50;

const GAP_TARGET = 0.7; // cost of missing a target note
const GAP_SUNG = 0.5; // cost of an extra sung note
const matchCost = (sung: number, target: number) => Math.min(Math.abs(sung - target), 3) / 3;

/** Align sung note pitches (fractional MIDI) to target MIDI notes. Returns, per target, the index of the matched sung note or -1. */
export function alignNotes(sung: number[], targets: number[]): { map: number[]; extra: number } {
  const n = targets.length, m = sung.length;
  const D: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  const B: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    D[i][0] = i * GAP_TARGET;
    B[i][0] = 1;
  }
  for (let j = 1; j <= m; j++) {
    D[0][j] = j * GAP_SUNG;
    B[0][j] = 2;
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const diag = D[i - 1][j - 1] + matchCost(sung[j - 1], targets[i - 1]);
      const up = D[i - 1][j] + GAP_TARGET;
      const left = D[i][j - 1] + GAP_SUNG;
      const best = Math.min(diag, up, left);
      D[i][j] = best;
      B[i][j] = diag === best ? 0 : up === best ? 1 : 2;
    }
  }
  const map = new Array<number>(n).fill(-1);
  let extra = 0;
  let i = n, j = m;
  while (i > 0 || j > 0) {
    const b = i === 0 ? 2 : j === 0 ? 1 : B[i][j];
    if (b === 0) {
      map[i - 1] = j - 1;
      i--;
      j--;
    } else if (b === 1) i--;
    else {
      extra++;
      j--;
    }
  }
  return { map, extra };
}

export function sungNotes(frames: PitchFrame[], a4 = DEFAULT_A4): SungNote[] {
  // 80 ms minimum: on vocadito this raised note F-measure from 66% to 73% (human agreement 78%).
  return heldNotes(frames, { minSec: 0.08, splitCents: 70 }).map((n) => {
    const core = n.length > 6 ? n.slice(2, -2) : n;
    return { midi: median(core.map((f) => freqToMidi(f.freq, a4))), start: n[0].t, end: n[n.length - 1].t };
  });
}

export function analysePattern(frames: PitchFrame[], targets: number[], a4 = DEFAULT_A4): PatternMetrics {
  const sung = sungNotes(frames, a4);
  const voicedSec = frames.filter(isVoiced).length * frameStep(frames);
  const empty: PatternMetrics = { notes: targets.map((t) => ({ targetMidi: t, sungMidi: null, cents: null, hit: false })), hits: 0, total: targets.length, hitRate: 0, meanAbsCents: null, missed: targets.length, extra: sung.length, octaveOffset: 0, voicedSec };
  if (sung.length === 0) return empty;
  // Whole-octave transposition (e.g. a reference outside the singer's octave).
  const k = Math.round((median(sung.map((s) => s.midi)) - median(targets)) / 12);
  const shifted = targets.map((t) => t + 12 * k);
  const { map, extra } = alignNotes(sung.map((s) => s.midi), shifted);
  const notes: NoteResult[] = targets.map((t, i) => {
    if (map[i] < 0) return { targetMidi: t, sungMidi: null, cents: null, hit: false };
    const s = sung[map[i]].midi;
    const cents = (s - shifted[i]) * 100;
    return { targetMidi: t, sungMidi: s, cents, hit: Math.abs(cents) <= HIT_CENTS };
  });
  const matched = notes.filter((n) => n.cents !== null);
  const hits = notes.filter((n) => n.hit).length;
  return {
    notes,
    hits,
    total: targets.length,
    hitRate: hits / targets.length,
    meanAbsCents: matched.length ? mean(matched.map((n) => Math.abs(n.cents!))) : null,
    missed: notes.length - matched.length,
    extra,
    octaveOffset: k,
    voicedSec,
  };
}
