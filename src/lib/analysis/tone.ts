/**
 * Tone (voice quality) features for a sustained note.
 *
 * All values are ACOUSTIC CORRELATES, never diagnoses:
 *  - brightnessHz     spectral centroid (80 Hz–8 kHz), magnitude-weighted
 *  - ringDb           energy 2–4 kHz relative to 50 Hz–2 kHz (the region of
 *                     the "singer's formant", associated with ring/projection)
 *  - h1h2Db           level of harmonic 1 minus harmonic 2; higher values are
 *                     associated with breathier phonation, low/negative with
 *                     pressed phonation. Strongly vowel- and pitch-dependent.
 *  - hnrDb            harmonics-to-noise estimate from the pitch detector's
 *                     periodicity (Boersma's r/(1−r)), higher = clearer tone
 *  - levelSdDb        SD of frame level (dB): loudness steadiness
 *
 * Caveats (surfaced in the UI): spectra depend on the microphone's frequency
 * response and the room, so compare tone only between takes with the same
 * microphone. HNR uses frames the pitch detector accepted (clarity ≥ 0.9),
 * so very breathy frames are excluded and HNR is biased upwards for breathy
 * voices.
 */
import FFT from "fft.js";
import type { PitchFrame } from "@/lib/audio/pitch";
import { median, sd } from "./stats";

/** Below this, the 2–4 kHz band holds no measurable energy (e.g. very soft, dark or band-limited audio). */
export const RING_FLOOR_DB = -60;

export interface ToneMetrics {
  brightnessHz: number;
  ringDb: number;
  h1h2Db: number;
  hnrDb: number;
  levelSdDb: number;
  framesUsed: number;
}

export interface ToneOptions {
  /** Engine time of the first sample in `samples` (Take.startT; 0 for offline buffers). */
  startT?: number;
  /** Only analyse frames inside [from, to] (e.g. the sustained core). */
  from?: number;
  to?: number;
  windowSize?: number;
  /** Cap on analysed frames, spread evenly. */
  maxFrames?: number;
}

const FFT_SIZE = 8192; // zero-padded for fine harmonic peak picking
let fftCache: { fft: FFT; out: number[]; input: number[] } | null = null;
function fft() {
  if (!fftCache) {
    const f = new FFT(FFT_SIZE);
    fftCache = { fft: f, out: f.createComplexArray(), input: new Array<number>(FFT_SIZE).fill(0) };
  }
  return fftCache;
}

/** Magnitude spectrum (bins 0..N/2) of a Hann-windowed, zero-padded frame. */
export function magnitudeSpectrum(frame: Float32Array): Float64Array {
  const { fft: f, out, input } = fft();
  const n = frame.length;
  for (let i = 0; i < FFT_SIZE; i++) input[i] = i < n ? frame[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))) : 0;
  f.realTransform(out, input);
  const mag = new Float64Array(FFT_SIZE / 2 + 1);
  for (let k = 0; k <= FFT_SIZE / 2; k++) mag[k] = Math.hypot(out[2 * k], out[2 * k + 1]);
  return mag;
}

function harmonicPeak(mag: Float64Array, f: number, f0: number, binHz: number): number {
  const lo = Math.max(1, Math.floor((f - 0.2 * f0) / binHz));
  const hi = Math.min(mag.length - 1, Math.ceil((f + 0.2 * f0) / binHz));
  let m = 0;
  for (let k = lo; k <= hi; k++) if (mag[k] > m) m = mag[k];
  return m;
}

function bandPower(mag: Float64Array, fLo: number, fHi: number, binHz: number): number {
  let s = 0;
  for (let k = Math.ceil(fLo / binHz); k <= Math.min(mag.length - 1, Math.floor(fHi / binHz)); k++) s += mag[k] * mag[k];
  return s;
}

export function hnrFromClarity(clarity: number): number {
  const r = Math.min(0.9999, Math.max(0.0001, clarity));
  return 10 * Math.log10(r / (1 - r));
}

export function analyseTone(samples: Float32Array, sampleRate: number, frames: PitchFrame[], opts: ToneOptions = {}): ToneMetrics | null {
  const W = opts.windowSize ?? 2048;
  const startT = opts.startT ?? 0;
  const binHz = sampleRate / FFT_SIZE;
  let cand = frames.filter((f) => f.freq !== null && (opts.from === undefined || f.t >= opts.from) && (opts.to === undefined || f.t <= opts.to));
  cand = cand.filter((f) => {
    const end = Math.round((f.t - startT) * sampleRate);
    return end - W >= 0 && end <= samples.length;
  });
  if (cand.length < 10) return null;
  const max = opts.maxFrames ?? 120;
  if (cand.length > max) {
    const step = cand.length / max;
    cand = Array.from({ length: max }, (_, i) => cand[Math.floor(i * step)]);
  }

  const centroids: number[] = [];
  const rings: number[] = [];
  const h1h2: number[] = [];
  for (const f of cand) {
    const end = Math.round((f.t - startT) * sampleRate);
    const mag = magnitudeSpectrum(samples.subarray(end - W, end));
    let num = 0;
    let den = 0;
    for (let k = Math.ceil(80 / binHz); k <= Math.min(mag.length - 1, Math.floor(8000 / binHz)); k++) {
      num += k * binHz * mag[k];
      den += mag[k];
    }
    if (den > 0) centroids.push(num / den);
    const low = bandPower(mag, 50, 2000, binHz);
    const high = bandPower(mag, 2000, 4000, binHz);
    if (low > 0 && high > 0) rings.push(10 * Math.log10(high / low));
    const a1 = harmonicPeak(mag, f.freq!, f.freq!, binHz);
    const a2 = harmonicPeak(mag, 2 * f.freq!, f.freq!, binHz);
    if (a1 > 0 && a2 > 0) h1h2.push(20 * Math.log10(a1 / a2));
  }
  const levels = cand.map((f) => 20 * Math.log10(Math.max(1e-6, f.rms)));
  return {
    brightnessHz: median(centroids),
    ringDb: median(rings),
    h1h2Db: median(h1h2),
    hnrDb: median(cand.map((f) => hnrFromClarity(f.clarity))),
    levelSdDb: sd(levels),
    framesUsed: cand.length,
  };
}
