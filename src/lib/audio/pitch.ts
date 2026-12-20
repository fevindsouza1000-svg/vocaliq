/**
 * Fundamental frequency (F0) tracking.
 *
 * Uses the McLeod Pitch Method (via `pitchy`), which is robust for the
 * voice and returns a clarity score we use to reject unvoiced/noisy frames.
 * Frames are rejected (freq = null) rather than guessed: VocalIQ never
 * reports a pitch it did not measure.
 */
import { PitchDetector } from "pitchy";
import { rms } from "./level";

export interface PitchFrame {
  /** Seconds since tracker start (caller-supplied clock). */
  t: number;
  /** Detected F0 in Hz, or null when no reliable pitch was found. */
  freq: number | null;
  /** 0..1 periodicity clarity reported by the detector. */
  clarity: number;
  /** Linear RMS level of the frame. */
  rms: number;
}

export interface PitchTrackerOptions {
  /** Frames below this clarity are treated as unvoiced. */
  minClarity?: number;
  /** Frames quieter than this linear RMS are treated as silence. */
  minRms?: number;
  /** Plausible singing F0 range. */
  minFreq?: number;
  maxFreq?: number;
}

export const DEFAULT_PITCH_OPTIONS: Required<PitchTrackerOptions> = {
  // Tuned for real microphones with browser auto-gain OFF: laptop mics often
  // deliver a sung voice at -45 to -30 dBFS, and room reverb lowers clarity.
  minClarity: 0.85,
  // ≈ -60 dBFS. Validated on real singers (vocadito, docs/validation): at 0.003 a voice
  // recorded at -40 dBFS peak was detected in 7% of frames; at 0.001, 64%, with no
  // false notes from broadband room noise (the clarity test rejects it).
  minRms: 0.001,
  minFreq: 60, // below a bass's low C2 (65 Hz)
  maxFreq: 1600, // above soprano high G6 (1568 Hz)
};

/**
 * Silence gate from the measured room noise floor: 6 dB above it, kept between
 * -66 and -50 dBFS. Tonal noise (hum, fans) can pass the clarity test, so the
 * gate must sit above the room's own level; without a room check, -60 dBFS.
 */
export function gateForNoiseFloor(noiseFloorDbfs: number | null | undefined): number {
  if (noiseFloorDbfs == null || !Number.isFinite(noiseFloorDbfs)) return DEFAULT_PITCH_OPTIONS.minRms;
  return Math.min(0.003, Math.max(0.0005, 10 ** ((noiseFloorDbfs + 6) / 20)));
}

export class PitchTracker {
  private detector: PitchDetector<Float32Array>;
  private opts: Required<PitchTrackerOptions>;
  readonly frameSize: number;
  get minRms(): number {
    return this.opts.minRms;
  }

  constructor(frameSize: number, opts: PitchTrackerOptions = {}) {
    this.frameSize = frameSize;
    this.detector = PitchDetector.forFloat32Array(frameSize);
    this.opts = { ...DEFAULT_PITCH_OPTIONS, ...opts };
  }

  analyse(frame: Float32Array, sampleRate: number, t: number): PitchFrame {
    const level = rms(frame);
    if (level < this.opts.minRms) return { t, freq: null, clarity: 0, rms: level };
    const [freq, clarity] = this.detector.findPitch(frame, sampleRate);
    const valid =
      clarity >= this.opts.minClarity &&
      Number.isFinite(freq) &&
      freq >= this.opts.minFreq &&
      freq <= this.opts.maxFreq;
    return { t, freq: valid ? freq : null, clarity, rms: level };
  }
}

/** Median of the voiced frequencies in a short window — removes single-frame glitches for display. */
export function medianFreq(frames: PitchFrame[]): number | null {
  const v = frames.map((f) => f.freq).filter((f): f is number => f !== null).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/**
 * Offline F0 track over a whole buffer, identical in framing to the live
 * engine (window `frameSize`, hop `hop`, frame time = end of window).
 */
export function trackPitch(samples: Float32Array, sampleRate: number, frameSize = 2048, hop = 512, opts?: PitchTrackerOptions): PitchFrame[] {
  const tracker = new PitchTracker(frameSize, opts);
  const out: PitchFrame[] = [];
  for (let end = frameSize; end <= samples.length; end += hop) {
    out.push(tracker.analyse(samples.subarray(end - frameSize, end), sampleRate, end / sampleRate));
  }
  return out;
}
