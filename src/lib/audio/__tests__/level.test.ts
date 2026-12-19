import { describe, it, expect } from "vitest";
import { rms, toDbfs, classifyNoiseFloor, clippingRatio } from "../level";

describe("level", () => {
  it("rms of a full-scale sine is 1/sqrt2", () => {
    const b = Float32Array.from({ length: 4800 }, (_, i) => Math.sin((2 * Math.PI * 100 * i) / 48000));
    expect(rms(b)).toBeCloseTo(Math.SQRT1_2, 3);
    expect(toDbfs(rms(b))).toBeCloseTo(-3.01, 1);
  });
  it("clamps silence", () => expect(toDbfs(0)).toBe(-100));
  it("classifies noise floor", () => {
    expect(classifyNoiseFloor(-70)).toBe("quiet");
    expect(classifyNoiseFloor(-50)).toBe("moderate");
    expect(classifyNoiseFloor(-30)).toBe("noisy");
  });
  it("detects clipping", () => expect(clippingRatio([1, 0, -1, 0.5])).toBe(0.5));
});
