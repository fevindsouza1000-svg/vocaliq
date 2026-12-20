import { describe, it, expect } from "vitest";
import { analyseSpeech } from "../speech";
import { analyseSong, heldNotes } from "../song";
import { frames, cents } from "./helpers";
import { midiToFreq } from "@/lib/audio/notes";

describe("analyseSpeech", () => {
  it("finds the habitual speaking pitch and spread", () => {
    // Intonation contour around 120 Hz with pauses.
    const f = frames(8, (t) => (t % 1 > 0.8 ? null : cents(120, 300 * Math.sin(2 * Math.PI * 0.7 * t))));
    const m = analyseSpeech(f)!;
    expect(Math.abs(m.medianFreq - 120)).toBeLessThan(6);
    expect(m.highMidi - m.lowMidi).toBeGreaterThan(3);
  });
  it("needs enough speech", () => {
    expect(analyseSpeech(frames(1, () => 120))).toBeNull();
  });
});

/** A melody of held notes (MIDI, seconds, cents offset) with short glides between. */
function melody(notes: [number, number, number][], vibrato = 0) {
  const total = notes.reduce((s, n) => s + n[1], 0);
  return frames(total, (t) => {
    let acc = 0;
    for (const [m, d, c] of notes) {
      if (t < acc + d) {
        if (t - acc > d - 0.05) return null; // breath/consonant gap
        return cents(midiToFreq(m), c + vibrato * Math.sin(2 * Math.PI * 5.5 * t));
      }
      acc += d;
    }
    return null;
  });
}

describe("analyseSong", () => {
  it("measures held-note intonation against the nearest note", () => {
    const f = melody([[60, 1, 10], [62, 1, 10], [64, 1, 10], [65, 1, 10], [67, 1.5, 10], [64, 1, 10]], 20);
    const m = analyseSong(f)!;
    expect(m.heldNotes).toBe(6);
    expect(m.medianAbsDeviationCents).toBeGreaterThan(5);
    expect(m.medianAbsDeviationCents).toBeLessThan(15);
    expect(m.meanDeviationCents).toBeGreaterThan(0);
    expect(Math.round(m.lowMidi)).toBe(60);
    expect(Math.round(m.highMidi)).toBe(67);
  });
  it("uses the singer's Sa as the grid in sargam mode", () => {
    // Sa tuned 30¢ above C4: on the A4 grid the notes look 30¢ sharp; on the Sa grid they're in tune.
    const notes: [number, number, number][] = [[60, 1, 30], [62, 1, 30], [64, 1, 30], [65, 1, 30], [67, 1, 30], [65, 1, 30], [64, 1, 30]];
    expect(analyseSong(melody(notes))!.medianAbsDeviationCents).toBeGreaterThan(25);
    const saMidi = 60 + 0.3;
    expect(analyseSong(melody(notes), { saMidi })!.medianAbsDeviationCents).toBeLessThan(3);
  });
  it("splits legato note changes without a gap", () => {
    const f = frames(3, (t) => midiToFreq(t < 1 ? 60 : t < 2 ? 62 : 64));
    expect(heldNotes(f)).toHaveLength(3);
  });
  it("keeps a note with wide operatic vibrato whole (VocalSet regression)", () => {
    // ±90¢ at 5.5 Hz for 2 s, then a whole tone up with the same vibrato.
    const f = frames(4, (t) => midiToFreq(t < 2 ? 60 : 62) * Math.pow(2, (90 * Math.sin(2 * Math.PI * 5.5 * t)) / 1200));
    const notes = heldNotes(f);
    expect(notes).toHaveLength(2);
    expect(notes[0][notes[0].length - 1].t - notes[0][0].t).toBeGreaterThan(1.7);
  });
  it("returns null for too little singing", () => {
    expect(analyseSong(melody([[60, 1, 0], [62, 1, 0]]))).toBeNull();
  });
});
