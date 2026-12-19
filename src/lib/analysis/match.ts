/**
 * Pitch-matching analysis: how closely, and how quickly, a sung note lands
 * on a reference note. Octave-displaced matches (common when a reference is
 * outside the singer's octave) are folded and flagged, not counted as misses.
 */
import type { PitchFrame } from "@/lib/audio/pitch";
import { midiToFreq, DEFAULT_A4 } from "@/lib/audio/notes";
import { mean, median } from "./stats";
import { centsTrack, foldOctaves, frameStep, isVoiced, removeOctaveGlitches } from "./segments";

export interface TrialMetrics {
  targetMidi: number;
  voicedSec: number;
  /** False when there wasn't enough clear pitch to score. */
  scored: boolean;
  settled: boolean;
  /** Seconds from the start of singing (first clear pitch) until the pitch stayed within ±50¢ for 200 ms. */
  settleSec: number | null;
  meanCents: number | null;
  meanAbsCents: number | null;
  /** % of steady-state frames within the tolerance. */
  withinTolPct: number | null;
  octaveOffset: number;
}

export const MATCH_TOLERANCE_CENTS = 25;
const SETTLE_TOL = 50;
const SETTLE_HOLD = 0.2;
const MIN_VOICED = 0.5;

export function analyseTrial(frames: PitchFrame[], targetMidi: number, windowStart: number, a4 = DEFAULT_A4): TrialMetrics {
  const clean = removeOctaveGlitches(frames);
  const voiced = clean.filter(isVoiced);
  const dt = frameStep(frames);
  const voicedSec = voiced.length * dt;
  const base: TrialMetrics = { targetMidi, voicedSec, scored: false, settled: false, settleSec: null, meanCents: null, meanAbsCents: null, withinTolPct: null, octaveOffset: 0 };
  if (voicedSec < MIN_VOICED) return base;

  const { cents, octaves } = foldOctaves(centsTrack(voiced, midiToFreq(targetMidi, a4)));

  let settleIdx = -1;
  for (let i = 0; i < voiced.length && settleIdx < 0; i++) {
    let j = i;
    let ok = true;
    while (j < voiced.length && voiced[j].t - voiced[i].t < SETTLE_HOLD) {
      if (Math.abs(cents[j]) > SETTLE_TOL) {
        ok = false;
        break;
      }
      j++;
    }
    if (ok && j < voiced.length) settleIdx = i;
    else if (ok && voiced[voiced.length - 1].t - voiced[i].t >= SETTLE_HOLD * 0.8) settleIdx = i;
  }
  const settled = settleIdx >= 0;
  // Steady state starts after the settle window, so the end of a scoop isn't counted as the held note.
  const steadyFrom = settled ? voiced[settleIdx].t + SETTLE_HOLD : windowStart + 0.4;
  const steady = cents.filter((_, i) => voiced[i].t >= steadyFrom);
  if (steady.length < 5) return { ...base, settled, settleSec: settled ? voiced[settleIdx].t - voiced[0].t : null, octaveOffset: octaves };

  return {
    targetMidi,
    voicedSec,
    scored: true,
    settled,
    settleSec: settled ? voiced[settleIdx].t - voiced[0].t : null,
    meanCents: mean(steady),
    meanAbsCents: mean(steady.map(Math.abs)),
    withinTolPct: (100 * steady.filter((c) => Math.abs(c) <= MATCH_TOLERANCE_CENTS).length) / steady.length,
    octaveOffset: octaves,
  };
}

export interface MatchSummary {
  trials: number;
  scored: number;
  meanAbsCents: number;
  meanSignedCents: number;
  tendency: "sharp" | "flat" | "none";
  medianSettleSec: number | null;
  /** Scored trials whose pitch settled within ±50¢ of the target. */
  settledTrials: number;
  withinTolPct: number;
  octaveTrials: number;
}

export function summariseMatch(trials: TrialMetrics[]): MatchSummary | null {
  const s = trials.filter((t) => t.scored);
  if (s.length === 0) return null;
  const signed = s.map((t) => t.meanCents!);
  const meanSigned = mean(signed);
  const sameSign = signed.filter((c) => Math.sign(c) === Math.sign(meanSigned)).length / s.length;
  const tendency = s.length >= 3 && Math.abs(meanSigned) >= 10 && sameSign >= 0.7 ? (meanSigned > 0 ? "sharp" : "flat") : "none";
  const settles = s.filter((t) => t.settleSec !== null).map((t) => t.settleSec!);
  return {
    trials: trials.length,
    scored: s.length,
    meanAbsCents: mean(s.map((t) => t.meanAbsCents!)),
    meanSignedCents: meanSigned,
    tendency,
    medianSettleSec: settles.length ? median(settles) : null,
    settledTrials: settles.length,
    withinTolPct: mean(s.map((t) => t.withinTolPct!)),
    octaveTrials: s.filter((t) => t.octaveOffset !== 0).length,
  };
}
