import { describe, it, expect } from "vitest";
import { alignNotes, analysePattern } from "../sequence";
import { frames, cents } from "./helpers";
import { midiToFreq } from "@/lib/audio/notes";
import { trackPitch } from "@/lib/audio/pitch";

const SCALE = [60, 62, 64, 65, 67, 65, 64, 62, 60];

/** Sung pattern: each note held for `sec` with short gaps; offsets in cents per note. */
function sing(notes: number[], sec: number, offsets: number[] = []) {
  return frames(notes.length * sec, (t) => {
    const i = Math.floor(t / sec);
    if (t - i * sec > sec - 0.04) return null; // articulation gap
    return cents(midiToFreq(notes[i]), offsets[i] ?? 0);
  });
}

describe("alignNotes", () => {
  it("maps a perfect performance one-to-one", () => {
    expect(alignNotes(SCALE, SCALE).map).toEqual(SCALE.map((_, i) => i));
  });
  it("handles a missed note", () => {
    const sung = [60, 62, 65, 67, 65, 64, 62, 60]; // skipped 64 on the way up
    const { map } = alignNotes(sung, SCALE);
    expect(map[2]).toBe(-1);
    expect(map.filter((x) => x >= 0)).toHaveLength(8);
  });
  it("handles an extra note", () => {
    const { map, extra } = alignNotes([60, 61.9, 62, 64, 65, 67, 65, 64, 62, 60].map((x, i) => (i === 1 ? 70 : x)), SCALE);
    expect(extra).toBe(1);
    expect(map.every((x) => x >= 0)).toBe(true);
  });
});

describe("analysePattern", () => {
  it("scores an accurate scale", () => {
    const m = analysePattern(sing(SCALE, 0.6, [5, -8, 10, 0, -5, 3, 8, -10, 0]), SCALE);
    expect(m.hits).toBe(9);
    expect(m.hitRate).toBe(1);
    expect(m.meanAbsCents!).toBeGreaterThan(3);
    expect(m.meanAbsCents!).toBeLessThan(10);
    expect(m.notes[2].cents!).toBeCloseTo(10, 0);
  });
  it("marks wrong notes as misses and keeps their error", () => {
    const m = analysePattern(sing(SCALE, 0.6, [0, 0, 0, 0, 80, 0, 0, 0, 0]), SCALE);
    expect(m.notes[4].hit).toBe(false);
    expect(m.notes[4].cents!).toBeCloseTo(80, 0);
    expect(m.hits).toBe(8);
  });
  it("accepts the pattern an octave away", () => {
    const m = analysePattern(sing(SCALE.map((x) => x + 12), 0.6), SCALE);
    expect(m.octaveOffset).toBe(1);
    expect(m.hitRate).toBe(1);
  });
  it("segments a fast run (0.3 s per note)", () => {
    const m = analysePattern(sing(SCALE, 0.3), SCALE);
    expect(m.hitRate).toBe(1);
  });
  it("reports silence as all missed", () => {
    const m = analysePattern(frames(3, () => null), SCALE);
    expect(m.hits).toBe(0);
    expect(m.missed).toBe(9);
    expect(m.meanAbsCents).toBeNull();
  });
  it("works end-to-end from audio with legato glides", () => {
    const SR = 48000, sec = 0.35;
    const n = Math.round(SR * sec * SCALE.length);
    const buf = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const k = Math.min(SCALE.length - 1, Math.floor(t / sec));
      const into = t - k * sec;
      // 40 ms glide from the previous note
      const prev = k > 0 ? SCALE[k - 1] : SCALE[0];
      const midi = into < 0.04 ? prev + (SCALE[k] - prev) * (into / 0.04) : SCALE[k];
      ph += (2 * Math.PI * midiToFreq(midi)) / SR;
      let s = 0;
      for (let h = 1; h <= 5; h++) s += Math.sin(ph * h) / h;
      buf[i] = 0.15 * s;
    }
    const m = analysePattern(trackPitch(buf, SR), SCALE);
    expect(m.hits).toBeGreaterThanOrEqual(8);
    expect(m.meanAbsCents!).toBeLessThan(15);
  });
});
