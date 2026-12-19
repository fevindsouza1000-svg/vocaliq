/**
 * Observed range from a glide / scale take.
 *
 * Uses only frames inside sustained phonation (≥300 ms) with high clarity,
 * after removing octave glitches. Extremes are taken from a 100 ms rolling
 * median, so a pitch must actually be sustained briefly to count — a stray
 * frame cannot extend the range, but a genuinely reached note is not trimmed. This is the range OBSERVED in
 * one take — not a voice classification and not comfortable tessitura.
 */
import type { PitchFrame } from "@/lib/audio/pitch";
import { freqToMidi, DEFAULT_A4 } from "@/lib/audio/notes";
import { median } from "./stats";
import { frameStep, removeOctaveGlitches, segmentDuration, voicedSegments } from "./segments";

export interface RangeMetrics {
  lowFreq: number;
  highFreq: number;
  /** Fractional MIDI values; round for display. */
  lowMidi: number;
  highMidi: number;
  spanSemitones: number;
  usableSec: number;
}

export const RANGE_MIN_USABLE_SEC = 1.5;

export function analyseRange(frames: PitchFrame[], a4 = DEFAULT_A4): RangeMetrics | null {
  const dt = frameStep(frames);
  const segs = voicedSegments(removeOctaveGlitches(frames)).filter((s) => segmentDuration(s) >= 0.3);
  const half = Math.max(1, Math.round(0.05 / dt));
  let usable = 0;
  let lowFreq = Infinity;
  let highFreq = -Infinity;
  for (const s of segs) {
    const fs = s.frames.filter((f) => f.clarity >= 0.93).map((f) => f.freq);
    usable += fs.length;
    for (let i = half; i < fs.length - half; i++) {
      const m = median(fs.slice(i - half, i + half + 1));
      if (m < lowFreq) lowFreq = m;
      if (m > highFreq) highFreq = m;
    }
  }
  const usableSec = usable * dt;
  if (usableSec < RANGE_MIN_USABLE_SEC || !Number.isFinite(lowFreq)) return null;
  const lowMidi = freqToMidi(lowFreq, a4);
  const highMidi = freqToMidi(highFreq, a4);
  return { lowFreq, highFreq, lowMidi, highMidi, spanSemitones: highMidi - lowMidi, usableSec };
}
