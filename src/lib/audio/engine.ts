/**
 * Real-time analysis loop over a MicSession.
 *
 * Runs on requestAnimationFrame, analyses each analyser frame for level and
 * pitch, keeps a rolling history, and notifies subscribers. Visualisations
 * read `history` directly in their own draw loop; React readouts subscribe
 * and throttle. Nothing here is persisted.
 */
import type { MicSession } from "./mic";
import { PitchTracker, medianFreq, type PitchFrame, type PitchTrackerOptions } from "./pitch";

export interface EngineSnapshot {
  frame: PitchFrame;
  /** Median-smoothed F0 over the last few frames (display use). */
  smoothedFreq: number | null;
  /** Latest raw time-domain buffer (reused; copy if you keep it). */
  waveform: Float32Array;
}

export class AnalysisEngine {
  readonly history: PitchFrame[] = [];
  private tracker: PitchTracker;
  private raf = 0;
  private t0 = 0;
  private listeners = new Set<(s: EngineSnapshot) => void>();
  private last: EngineSnapshot | null = null;

  constructor(
    private session: MicSession,
    private historySeconds = 10,
    opts?: PitchTrackerOptions,
  ) {
    this.tracker = new PitchTracker(session.analyser.fftSize, opts);
  }

  start(): void {
    this.t0 = performance.now();
    const tick = () => {
      if (!this.session.active) return;
      const buf = this.session.readFrame();
      const t = (performance.now() - this.t0) / 1000;
      const frame = this.tracker.analyse(buf, this.session.sampleRate, t);
      this.history.push(frame);
      while (this.history.length && this.history[0].t < t - this.historySeconds) this.history.shift();
      const recent = this.history.slice(-5);
      const snap: EngineSnapshot = { frame, smoothedFreq: frame.freq === null ? null : medianFreq(recent), waveform: buf };
      this.last = snap;
      this.listeners.forEach((l) => l(snap));
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  get latest(): EngineSnapshot | null {
    return this.last;
  }

  get elapsed(): number {
    return (performance.now() - this.t0) / 1000;
  }

  subscribe(fn: (s: EngineSnapshot) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.listeners.clear();
  }
}
