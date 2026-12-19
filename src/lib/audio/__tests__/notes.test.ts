import { describe, it, expect } from "vitest";
import { freqToMidi, midiToFreq, midiToName, nearestNote, centsBetween, swaraFor } from "../notes";

describe("note math", () => {
  it("maps A4 and middle C", () => {
    expect(freqToMidi(440)).toBeCloseTo(69, 10);
    expect(midiToFreq(60)).toBeCloseTo(261.6256, 3);
    expect(midiToName(60)).toBe("C4");
    expect(midiToName(69)).toBe("A4");
    expect(midiToName(61)).toBe("C♯4");
    expect(midiToName(47)).toBe("B2");
  });
  it("respects a custom A4 reference", () => {
    expect(freqToMidi(432, 432)).toBeCloseTo(69, 10);
  });
  it("computes cents deviation", () => {
    expect(centsBetween(880, 440)).toBeCloseTo(1200, 8);
    const n = nearestNote(445);
    expect(n.name).toBe("A4");
    expect(n.cents).toBeCloseTo(19.56, 1);
    const flat = nearestNote(midiToFreq(64) * Math.pow(2, -30 / 1200));
    expect(flat.name).toBe("E4");
    expect(flat.cents).toBeCloseTo(-30, 6);
  });
});

describe("sargam relative to Sa", () => {
  const sa = midiToFreq(48); // C3
  it("identifies swaras and saptak", () => {
    expect(swaraFor(sa, sa)).toMatchObject({ name: "Sa", saptak: "madhya" });
    expect(swaraFor(midiToFreq(55), sa)).toMatchObject({ name: "Pa", saptak: "madhya" });
    expect(swaraFor(midiToFreq(51), sa)).toMatchObject({ name: "Ga", variant: "komal" });
    expect(swaraFor(midiToFreq(54), sa)).toMatchObject({ name: "Ma", variant: "tivra" });
    expect(swaraFor(midiToFreq(43), sa)).toMatchObject({ name: "Pa", saptak: "mandra" });
    expect(swaraFor(midiToFreq(60), sa)).toMatchObject({ name: "Sa", saptak: "taar" });
  });
  it("works for a non-C tonic", () => {
    const saG = midiToFreq(55);
    expect(swaraFor(midiToFreq(62), saG)).toMatchObject({ name: "Pa" });
  });
});
