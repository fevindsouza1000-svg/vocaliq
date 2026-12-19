/**
 * Pitch / note mathematics. Pure functions, no browser APIs — fully unit tested.
 *
 * Conventions:
 *  - MIDI note numbers: A4 = 69, middle C (C4) = 60.
 *  - Cents: 100 cents = 1 equal-tempered semitone. Positive = sharp.
 */

export const DEFAULT_A4 = 440;

const SHARP_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] as const;

export function freqToMidi(freq: number, a4 = DEFAULT_A4): number {
  return 69 + 12 * Math.log2(freq / a4);
}

export function midiToFreq(midi: number, a4 = DEFAULT_A4): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

/** Signed distance in cents from `ref` to `freq`. */
export function centsBetween(freq: number, ref: number): number {
  return 1200 * Math.log2(freq / ref);
}

export function midiToName(midi: number): string {
  const m = Math.round(midi);
  const pc = ((m % 12) + 12) % 12;
  const octave = Math.floor(m / 12) - 1;
  return `${SHARP_NAMES[pc]}${octave}`;
}

export function pitchClassName(midi: number): string {
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  return SHARP_NAMES[pc];
}

export function midiOctave(midi: number): number {
  return Math.floor(Math.round(midi) / 12) - 1;
}

export function isBlackKey(midi: number): boolean {
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  return [1, 3, 6, 8, 10].includes(pc);
}

export interface NearestNote {
  midi: number; // integer MIDI of nearest equal-tempered note
  name: string; // e.g. "A4"
  targetFreq: number; // frequency of that note
  cents: number; // deviation of input from target, -50..+50
}

export function nearestNote(freq: number, a4 = DEFAULT_A4): NearestNote {
  const exact = freqToMidi(freq, a4);
  const midi = Math.round(exact);
  const targetFreq = midiToFreq(midi, a4);
  return { midi, name: midiToName(midi), targetFreq, cents: centsBetween(freq, targetFreq) };
}

/* ------------------------------------------------------------------ */
/* Hindustani sargam relative to a user-selected Sa (tonic).           */
/* ------------------------------------------------------------------ */

/** 12 swaras of the Hindustani chromatic octave, offset in semitones from Sa. */
export const SWARAS = [
  { short: "S", name: "Sa", variant: "shuddha" },
  { short: "r", name: "Re", variant: "komal" },
  { short: "R", name: "Re", variant: "shuddha" },
  { short: "g", name: "Ga", variant: "komal" },
  { short: "G", name: "Ga", variant: "shuddha" },
  { short: "m", name: "Ma", variant: "shuddha" },
  { short: "M", name: "Ma", variant: "tivra" },
  { short: "P", name: "Pa", variant: "shuddha" },
  { short: "d", name: "Dha", variant: "komal" },
  { short: "D", name: "Dha", variant: "shuddha" },
  { short: "n", name: "Ni", variant: "komal" },
  { short: "N", name: "Ni", variant: "shuddha" },
] as const;

export type Saptak = "mandra" | "madhya" | "taar" | "beyond";

export interface SwaraReading {
  short: string;
  name: string;
  variant: "shuddha" | "komal" | "tivra";
  saptak: Saptak;
  /** Deviation in cents from the equal-tempered position of this swara. */
  cents: number;
  /** Signed semitone offset from madhya Sa. */
  offset: number;
}

/**
 * Map a frequency to the nearest swara relative to `saFreq`.
 * Note: uses 12-tone equal temperament positions. Hindustani intonation
 * (shruti) can legitimately differ from these by several cents; the UI must
 * present cents as a reference, not as an error.
 */
export function swaraFor(freq: number, saFreq: number): SwaraReading {
  const exact = 12 * Math.log2(freq / saFreq);
  const offset = Math.round(exact);
  const idx = ((offset % 12) + 12) % 12;
  const oct = Math.floor(offset / 12);
  const saptak: Saptak = oct === -1 ? "mandra" : oct === 0 ? "madhya" : oct === 1 ? "taar" : "beyond";
  const s = SWARAS[idx];
  return { short: s.short, name: s.name, variant: s.variant, saptak, cents: (exact - offset) * 100, offset };
}

/** Common Sa choices, as MIDI notes. Singers choose their own tonic. */
export const SA_PRESETS: { label: string; midi: number }[] = [
  { label: "G♯2 (low male)", midi: 44 },
  { label: "A2", midi: 45 },
  { label: "A♯2", midi: 46 },
  { label: "B2", midi: 47 },
  { label: "C3 (common male)", midi: 48 },
  { label: "C♯3 (common male)", midi: 49 },
  { label: "D3", midi: 50 },
  { label: "D♯3", midi: 51 },
  { label: "E3", midi: 52 },
  { label: "F3", midi: 53 },
  { label: "F♯3", midi: 54 },
  { label: "G3 (common female)", midi: 55 },
  { label: "G♯3 (common female)", midi: 56 },
  { label: "A3 (common female)", midi: 57 },
  { label: "A♯3", midi: 58 },
  { label: "B3", midi: 59 },
  { label: "C4", midi: 60 },
];
