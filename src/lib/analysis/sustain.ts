/**
 * Sustained-note analysis.
 *
 * The longest continuous phonation is split into:
 *   slow component  = contour smoothed by two 0.5 s boxcars (≈1 s triangular
 *                     window; removes vibrato almost entirely)
 *   fast component  = contour − slow  → vibrato analysis
 * From the slow component we report drift (linear trend, cents/s) and
 * stability (SD of the slow component around that trend — unintended
 * wander, not vibrato).
 */
import type { PitchFrame } from "@/lib/audio/pitch";
import { midiToFreq, nearestNote, DEFAULT_A4 } from "@/lib/audio/notes";
import { boxcar, linearFit, mean, median, sd } from "./stats";
import { centsTrack, foldOctaves, frameStep, removeOctaveGlitches, segmentDuration, voicedSegments, voicedSeconds } from "./segments";
import { analyseVibrato, type VibratoMetrics } from "./vibrato";

export interface SustainMetrics {
  /** Longest continuous phonation, seconds (gaps ≤120 ms bridged). */
  phonationSec: number;
  voicedSec: number;
  meanFreq: number;
  nearestNote: string;
  targetMidi: number | null;
  /** Signed mean offset from target in cents (octave-folded), null without target. */
  meanOffsetCents: number | null;
  meanAbsOffsetCents: number | null;
  /** Whole octaves between the sung note and the target (0 = same octave). */
  octaveOffset: number;
  driftCentsPerSec: number;
  /** SD of slow pitch wander around the trend, cents. */
  stabilityCents: number;
  vibrato: VibratoMetrics;
  medianClarity: number;
  /** Time span (engine clock) of the analysed core, after trimming onset and release. */
  coreStart: number;
  coreEnd: number;
}

export const SUSTAIN_MIN_SEC = 1.0;

export function analyseSustain(frames: PitchFrame[], opts: { targetMidi?: number | null; a4?: number } = {}): SustainMetrics | null {
  const a4 = opts.a4 ?? DEFAULT_A4;
  const clean = removeOctaveGlitches(frames);
  const segs = voicedSegments(clean);
  if (segs.length === 0) return null;
  const longest = segs.reduce((a, b) => (segmentDuration(b) > segmentDuration(a) ? b : a));
  const dur = segmentDuration(longest);
  if (dur < SUSTAIN_MIN_SEC) return null;

  // Exclude onset (scoop/attack) and release.
  const onset = dur > 1.5 ? 0.3 : 0.15;
  const release = dur > 1.5 ? 0.2 : 0.1;
  const core = longest.frames.filter((f) => f.t >= longest.start + onset && f.t <= longest.end - release);
  if (core.length < 10) return null;

  const dt = frameStep(core);
  const geoMean = Math.exp(mean(core.map((f) => Math.log(f.freq))));
  const targetMidi = opts.targetMidi ?? null;
  const ref = targetMidi !== null ? midiToFreq(targetMidi, a4) : geoMean;
  let series = centsTrack(core, ref);
  let octaveOffset = 0;
  if (targetMidi !== null) {
    const folded = foldOctaves(series);
    series = folded.cents;
    octaveOffset = folded.octaves;
  }
  const times = core.map((f) => f.t);

  const w = Math.max(3, Math.round(0.5 / dt) | 1);
  const slow = boxcar(boxcar(series, w), w);
  const fit = linearFit(times, slow);
  const wander = slow.map((s, i) => s - (fit.slope * times[i] + fit.intercept));
  const fast = series.map((s, i) => s - slow[i]);

  // Edges of the smoothed contour are less reliable for vibrato.
  const edge = Math.round(0.25 / dt);
  const vib = analyseVibrato(fast.slice(edge, Math.max(edge, fast.length - edge)), dt);

  return {
    phonationSec: dur,
    voicedSec: voicedSeconds(frames),
    meanFreq: geoMean,
    nearestNote: nearestNote(geoMean, a4).name,
    targetMidi,
    meanOffsetCents: targetMidi !== null ? mean(series) : null,
    meanAbsOffsetCents: targetMidi !== null ? mean(series.map(Math.abs)) : null,
    octaveOffset,
    driftCentsPerSec: fit.slope,
    stabilityCents: sd(wander),
    vibrato: vib,
    medianClarity: median(core.map((f) => f.clarity)),
    coreStart: core[0].t,
    coreEnd: core[core.length - 1].t,
  };
}
