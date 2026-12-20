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
import { boxcar, mean, median, percentile, sd } from "./stats";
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

/**
 * Splits voiced segments into held notes. A new note starts when the pitch,
 * averaged over ~150 ms, moves more than `splitCents` from the current note.
 * The averaging matters: classical vibrato swings ±50–100 cents at 5–7 Hz and,
 * compared frame by frame, chopped sustained notes into fragments (found on
 * VocalSet's vibrato arpeggios; see docs/validation/vocalset.md). A 150 ms
 * moving average cuts a 5.5 Hz swing to about a fifth.
 */
export function heldNotes(frames: PitchFrame[], opts: { minSec?: number; splitCents?: number; smoothSec?: number } = {}): VoicedFrame[][] {
  const minSec = opts.minSec ?? NOTE_MIN_SEC;
  const split = opts.splitCents ?? SPLIT_CENTS;
  const dt = frameStep(frames);
  const w = Math.max(1, Math.round((opts.smoothSec ?? 0.15) / dt) | 1);
  const notes: VoicedFrame[][] = [];
  for (const seg of voicedSegments(removeOctaveGlitches(frames), 0.06)) {
    const raw = seg.frames.map((f) => 1200 * Math.log2(f.freq));
    const smooth = boxcar(raw, w);
    let cur: VoicedFrame[] = [];
    let curRaw: number[] = [];
    let curS: number[] = [];
    let ref = 0;
    let refS = 0;
    seg.frames.forEach((f, i) => {
      // Split only when the frame AND the ~150 ms average have moved: a real note
      // change moves both; vibrato moves only the frame.
      if (cur.length && Math.abs(raw[i] - ref) > split && Math.abs(smooth[i] - refS) > split / 2) {
        notes.push(cur);
        cur = [];
        curRaw = [];
        curS = [];
      }
      cur.push(f);
      curRaw.push(raw[i]);
      curS.push(smooth[i]);
      // References = medians of the note so far (robust to slides and vibrato).
      ref = median(curRaw.slice(-25));
      refS = median(curS.slice(-25));
    });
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
