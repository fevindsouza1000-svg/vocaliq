/**
 * Reference sound synthesis: single reference notes and a sustained drone.
 * Synthesised with Web Audio oscillators — no samples are downloaded.
 */
import { midiToFreq, DEFAULT_A4 } from "./notes";

let shared: AudioContext | null = null;
function ctx(): AudioContext {
  if (!shared || shared.state === "closed") shared = new AudioContext();
  if (shared.state === "suspended") void shared.resume();
  return shared;
}

/** Soft, piano-ish reference note with a gentle harmonic stack and decay. */
export function playReferenceNote(midi: number, durationSec = 1.6, a4 = DEFAULT_A4, delaySec = 0): void {
  const ac = ctx();
  const f = midiToFreq(midi, a4);
  const now = ac.currentTime + delaySec;
  const out = ac.createGain();
  out.gain.setValueAtTime(0, now);
  out.gain.linearRampToValueAtTime(0.28, now + 0.015);
  out.gain.exponentialRampToValueAtTime(0.08, now + 0.5);
  out.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  out.connect(ac.destination);
  [1, 2, 3, 4].forEach((h, i) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = "sine";
    o.frequency.value = f * h;
    g.gain.value = [1, 0.35, 0.12, 0.05][i];
    o.connect(g).connect(out);
    o.start(now);
    o.stop(now + durationSec + 0.05);
  });
}

export interface DroneOptions {
  saMidi: number;
  /** Second drone string: Pa (fifth), Ma (fourth) or Ni (major seventh), as used for different raags. */
  second: "Pa" | "Ma" | "Ni";
  volume?: number;
  a4?: number;
}

/**
 * Basic sustained drone (Sa + chosen second string + lower Sa).
 * This is a simple synthesised reference, NOT a sampled tanpura; it provides
 * a stable tonic for pitch practice.
 */
export class Drone {
  private nodes: AudioScheduledSourceNode[] = [];
  private master: GainNode | null = null;

  start(opts: DroneOptions): void {
    this.stop();
    const ac = ctx();
    const a4 = opts.a4 ?? DEFAULT_A4;
    const now = ac.currentTime;
    const master = ac.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(opts.volume ?? 0.16, now + 1.2);
    // Low-pass for warmth.
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1800;
    master.connect(lp).connect(ac.destination);
    this.master = master;

    const secondOffset = { Pa: -5, Ma: -7, Ni: -1 }[opts.second]; // below madhya Sa, as tuned on tanpura
    const strings = [
      { midi: opts.saMidi + secondOffset, gain: 0.7, lfo: 0.13 },
      { midi: opts.saMidi, gain: 0.9, lfo: 0.17 },
      { midi: opts.saMidi, gain: 0.6, lfo: 0.21, detune: 3 },
      { midi: opts.saMidi - 12, gain: 0.8, lfo: 0.11 },
    ];
    for (const s of strings) {
      const f = midiToFreq(s.midi, a4);
      const strGain = ac.createGain();
      strGain.gain.value = s.gain / strings.length;
      // Slow amplitude movement so the drone breathes like plucked strings.
      const lfo = ac.createOscillator();
      const lfoGain = ac.createGain();
      lfo.frequency.value = s.lfo;
      lfoGain.gain.value = (s.gain / strings.length) * 0.35;
      lfo.connect(lfoGain).connect(strGain.gain);
      lfo.start(now);
      this.nodes.push(lfo);
      strGain.connect(master);
      [1, 2, 3, 4, 5, 6].forEach((h, i) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = "sine";
        o.frequency.value = f * h;
        o.detune.value = s.detune ?? 0;
        g.gain.value = [1, 0.5, 0.33, 0.22, 0.12, 0.08][i];
        o.connect(g).connect(strGain);
        o.start(now);
        this.nodes.push(o);
      });
    }
  }

  setVolume(v: number): void {
    if (!this.master) return;
    const ac = ctx();
    this.master.gain.cancelScheduledValues(ac.currentTime);
    this.master.gain.setTargetAtTime(v, ac.currentTime, 0.08);
  }

  get playing(): boolean {
    return this.nodes.length > 0;
  }

  stop(): void {
    if (!this.master) return;
    const ac = ctx();
    const now = ac.currentTime;
    const m = this.master;
    m.gain.cancelScheduledValues(now);
    m.gain.setValueAtTime(m.gain.value, now);
    m.gain.linearRampToValueAtTime(0, now + 0.4);
    const nodes = this.nodes;
    nodes.forEach((n) => n.stop(now + 0.45));
    this.nodes = [];
    this.master = null;
  }
}

/**
 * Plays back an in-memory recording. Returns a stop function.
 * Recordings never leave the browser.
 */
export function playSamples(samples: Float32Array, sampleRate: number, onEnded?: () => void): () => void {
  const ac = ctx();
  const buf = ac.createBuffer(1, samples.length, sampleRate);
  buf.copyToChannel(new Float32Array(samples), 0);
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.connect(ac.destination);
  src.onended = () => onEnded?.();
  src.start();
  return () => {
    try {
      src.stop();
    } catch {
      /* already stopped */
    }
  };
}


/** Plays a melodic pattern with notes scheduled on the audio clock. Returns its total duration (s). */
export function playPattern(midis: number[], noteSec: number, a4 = DEFAULT_A4): number {
  midis.forEach((m, i) => playReferenceNote(m, Math.max(0.25, noteSec * 1.15), a4, 0.05 + i * noteSec));
  return 0.05 + midis.length * noteSec + 0.3;
}
