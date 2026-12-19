/**
 * Vibrato analysis on a sustained note.
 *
 * Input is the fast component of the pitch contour in cents (contour minus a
 * ~1 s triangular smoothing, see sustain.ts), sampled every `dt` seconds.
 * Cycles are found with hysteresis zero-crossings; rate, extent and
 * regularity are medians/ratios over cycles inside the 3–9 Hz band. A tone
 * is reported as having vibrato only when the oscillation is periodic,
 * sustained for ≥3 cycles and at least 8 cents in extent.
 */
import { boxcar, median, mean, sd } from "./stats";

export interface VibratoMetrics {
  detected: boolean;
  /** Oscillations per second. */
  rateHz: number | null;
  /** Half peak-to-peak deviation, cents (the conventional "±" extent). */
  extentCents: number | null;
  /** Coefficient of variation of cycle length; lower = more regular. */
  regularity: number | null;
  cycles: number;
}

const NONE: VibratoMetrics = { detected: false, rateHz: null, extentCents: null, regularity: null, cycles: 0 };

export const VIBRATO_BAND = { minHz: 3, maxHz: 9 };

export function analyseVibrato(residual: number[], dt: number): VibratoMetrics {
  if (residual.length * dt < 1.2) return NONE;
  const r = boxcar(residual, 3);
  const h = Math.max(2, 0.3 * sd(r));

  // Hysteresis up-crossings, timed at the interpolated zero before crossing +h.
  const ups: number[] = [];
  let state: "low" | "high" | null = null;
  let lastZero = 0;
  for (let i = 1; i < r.length; i++) {
    if (r[i - 1] < 0 && r[i] >= 0) lastZero = (i - 1 + -r[i - 1] / (r[i] - r[i - 1])) * dt;
    if (r[i] < -h) state = "low";
    else if (r[i] > h) {
      if (state === "low") ups.push(lastZero);
      state = "high";
    }
  }
  if (ups.length < 2) return NONE;

  const periods: number[] = [];
  const extents: number[] = [];
  for (let k = 1; k < ups.length; k++) {
    const p = ups[k] - ups[k - 1];
    if (p < 1 / VIBRATO_BAND.maxHz || p > 1 / VIBRATO_BAND.minHz) continue;
    periods.push(p);
    const a = Math.floor(ups[k - 1] / dt);
    const b = Math.min(r.length, Math.ceil(ups[k] / dt) + 1);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = a; i < b; i++) {
      if (r[i] < lo) lo = r[i];
      if (r[i] > hi) hi = r[i];
    }
    extents.push((hi - lo) / 2);
  }
  if (periods.length === 0) return { ...NONE, cycles: 0 };

  const period = median(periods);
  const validFraction = periods.length / (ups.length - 1);
  const periodicity = autocorrAt(r, Math.round(period / dt));
  const rateHz = 1 / period;
  const extentCents = median(extents);
  const regularity = periods.length > 1 ? sd(periods) / mean(periods) : 0;
  const detected = periods.length >= 3 && extentCents >= 8 && periodicity >= 0.3 && validFraction >= 0.6;

  return { detected, rateHz, extentCents, regularity, cycles: periods.length };
}

/** Normalised autocorrelation at a given lag (−1..1). */
export function autocorrAt(x: number[], lag: number): number {
  if (lag <= 0 || lag >= x.length) return 0;
  const m = mean(x);
  let num = 0;
  let den = 0;
  for (let i = 0; i < x.length; i++) {
    const a = x[i] - m;
    den += a * a;
    if (i + lag < x.length) num += a * (x[i + lag] - m);
  }
  return den === 0 ? 0 : num / den;
}
