/** Melodic patterns for the interactive player. Steps are semitones from the starting note (or Sa). */
export interface Pattern {
  id: string;
  title: string;
  steps: number[];
  /** Seconds per note at normal tempo. */
  noteSec: number;
  pathway: "any" | "hindustani" | "western";
  description: string;
}

export const PATTERNS: Pattern[] = [
  { id: "five-note-scale", title: "Five-note scale", steps: [0, 2, 4, 5, 7, 5, 4, 2, 0], noteSec: 0.6, pathway: "any", description: "Do–re–mi–fa–so and back. The basic pitch-accuracy pattern." },
  { id: "five-note-run", title: "Five-note run (agility)", steps: [0, 2, 4, 5, 7, 5, 4, 2, 0], noteSec: 0.3, pathway: "any", description: "The same five notes, faster. Measures how cleanly you move between notes." },
  { id: "major-arpeggio", title: "Major arpeggio", steps: [0, 4, 7, 12, 7, 4, 0], noteSec: 0.6, pathway: "western", description: "1–3–5–8–5–3–1. Trains accurate leaps." },
  { id: "intervals-ladder", title: "Interval ladder", steps: [0, 2, 0, 4, 0, 5, 0, 7, 0], noteSec: 0.6, pathway: "western", description: "Second, third, fourth and fifth, each returning home." },
  { id: "sargam-aroha-avaroha", title: "Sargam aroha–avaroha", steps: [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0], noteSec: 0.55, pathway: "hindustani", description: "S R G m P D N Ṡ and back (Bilawal), from your Sa." },
  { id: "alankar-1", title: "Alankar: S R G, R G m…", steps: [0, 2, 4, 2, 4, 5, 4, 5, 7, 5, 7, 9, 7, 9, 11, 9, 11, 12], noteSec: 0.4, pathway: "hindustani", description: "Three-note groups climbing the octave from your Sa." },
];

export function findPattern(id: string | null | undefined): Pattern | undefined {
  return PATTERNS.find((p) => p.id === id);
}
