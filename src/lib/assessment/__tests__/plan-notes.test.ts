import { describe, it, expect } from "vitest";
import { acrossRangeTargets } from "../plan-notes";
import { hold, range } from "./fixtures";

describe("acrossRangeTargets", () => {
  it("places low/mid/high targets inside the observed range", () => {
    expect(acrossRangeTargets({ range: range(45, 69), vowel: null })).toEqual([50, 57, 64]);
  });
  it("falls back to the comfortable vowel when the range is narrow or missing", () => {
    expect(acrossRangeTargets({ range: range(55, 58), vowel: hold(null) })).toEqual([53, 57, 61]);
    expect(acrossRangeTargets({ range: null, vowel: null })).toEqual([]);
  });
});
