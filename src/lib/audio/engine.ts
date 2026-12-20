/**
 * Real-time analysis driven by the capture worklet.
 *
 * Every worklet chunk (hop = 512 samples ≈ 10.7 ms at 48 kHz) shifts a
 * sliding window and runs pitch detection, so F0 frames are evenly spaced in
 * sample time — required for vibrato and stability metrics. Frame time `t`
 * is seconds of audio since the engine started (end of analysis window).
 *
 * Takes: beginTake()/endTake() capture the raw samples and F0 frames for an
 * exercise in memory only. Nothing here is persisted or uploaded.
 */
import type { MicSession } from "./mic";
import { PitchTracker, medianFreq, type PitchFrame, type PitchTrackerOptions } from "./pitch";

export interface EngineSnapshot {
  frame: PitchFrame;
  /** Median-smoothed F0 over the last few frames (display use). */
  smoothedFreq: number | null;
  /** Current analysis window (reused buffer; copy if you keep it). */
  waveform: Float32Array;
}

export interface Take {
  samples: Float32Array;
  frames: PitchFrame[];
  sampleRate: number;
  startT: number;
  endT: number;
}

export class AnalysisEngine {
  /** Rolling history for live displays. */
  readonly history: PitchFrame[] = [];
  readonly sampleRate: number;
  private tracker: PitchTracker;
  private window: Float32Array;
  private filled = 0;
  private samplesSeen = 0;
  private listeners = new Set<(s: EngineSnapshot) => void>();
  private last: EngineSnapshot | null = null;
  private unsubChunk: (() => void) | null = null;
  private take: { chunks: Float32Array[]; frames: PitchFrame[]; startT: number; maxSamples: number; n: number } | null = null;

  constructor(
    private session: MicSession,
    private historySeconds = 10,
    opts?: PitchTrackerOptions,
  ) {
    const frameSize = session.analyser.fftSize;
    this.sampleRate = session.sampleRate;
    this.tracker = new PitchTracker(frameSize, opts);
    this.window = new Float32Array(frameSize);
  }

  start(): void {
    this.unsubChunk = this.session.onChunk((c) => this.onChunk(c));
  }

  /** Exposed for tests and offline feeding. */
  onChunk(chunk: Float32Array): void {
    const N = this.window.length;
    const len = Math.min(chunk.length, N);
    this.window.copyWithin(0, len);
    this.window.set(chunk.subarray(chunk.length - len), N - len);
    this.samplesSeen += chunk.length;
    this.filled = Math.min(N, this.filled + chunk.length);

    if (this.take && this.take.n < this.take.maxSamples) {
      this.take.chunks.push(chunk.slice());
      this.take.n += chunk.length;
    }
    if (this.filled < N) return;

    const t = this.samplesSeen / this.sampleRate;
    const frame = this.tracker.analyse(this.window, this.sampleRate, t);
    this.history.push(frame);
    while (this.history.length && this.history[0].t < t - this.historySeconds) this.history.shift();
    if (this.take) this.take.frames.push(frame);

    const snap: EngineSnapshot = { frame, smoothedFreq: frame.freq === null ? null : medianFreq(this.history.slice(-5)), waveform: this.window };
    this.last = snap;
    this.listeners.forEach((l) => l(snap));
  }

  /** Linear RMS below which frames count as silence (from the room check). */
  get gate(): number {
    return this.tracker.minRms;
  }

  get latest(): EngineSnapshot | null {
    return this.last;
  }

  /** Seconds of audio processed (the engine's clock). */
  get elapsed(): number {
    return this.samplesSeen / this.sampleRate;
  }

  get recording(): boolean {
    return this.take !== null;
  }

  /** Start keeping samples and frames in memory (max `maxSeconds`). */
  beginTake(maxSeconds = 60): void {
    this.take = { chunks: [], frames: [], startT: this.elapsed, maxSamples: Math.round(maxSeconds * this.sampleRate), n: 0 };
  }

  endTake(): Take | null {
    const tk = this.take;
    this.take = null;
    if (!tk) return null;
    const samples = new Float32Array(tk.n);
    let o = 0;
    for (const c of tk.chunks) {
      samples.set(c, o);
      o += c.length;
    }
    return { samples, frames: tk.frames, sampleRate: this.sampleRate, startT: tk.startT, endT: this.elapsed };
  }

  subscribe(fn: (s: EngineSnapshot) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  stop(): void {
    this.unsubChunk?.();
    this.unsubChunk = null;
    this.take = null;
    this.listeners.clear();
  }
}
