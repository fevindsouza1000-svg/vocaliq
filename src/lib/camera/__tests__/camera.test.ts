import { describe, it, expect } from "vitest";
import { faceFrameMetrics, poseFrameMetrics, anglesFromMatrix, FACE, POSE, type Pt, type FaceFrame, type PoseFrame } from "../metrics";
import { analyseMouthPixels, pointInPolygon } from "../tongue";
import { summariseVisual, type PhaseCapture } from "../analysis";

/** Minimal synthetic face: only the indices the metrics use. */
function face({ open = 0.02, width = 0.2, rotate = 0, chinY = 0.75, cornerDy = 0 } = {}): Pt[] {
  const lm: Pt[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  const set = (i: number, x: number, y: number) => (lm[i] = { x, y });
  set(FACE.eyeOuterA, 0.4, 0.4);
  set(FACE.eyeOuterB, 0.6, 0.4); // eye distance 0.2
  set(FACE.noseTip, 0.5, 0.52);
  set(FACE.upperInnerLip, 0.5, 0.62 - open / 2);
  set(FACE.lowerInnerLip, 0.5, 0.62 + open / 2);
  set(FACE.mouthCornerA, 0.5 - width / 2, 0.62);
  set(FACE.mouthCornerB, 0.5 + width / 2, 0.62 + cornerDy);
  set(FACE.chin, 0.5, chinY);
  if (rotate) {
    const a = (rotate * Math.PI) / 180;
    for (const p of lm) {
      const x = p.x - 0.5, y = p.y - 0.5;
      p.x = 0.5 + x * Math.cos(a) - y * Math.sin(a);
      p.y = 0.5 + x * Math.sin(a) + y * Math.cos(a);
    }
  }
  return lm;
}

describe("faceFrameMetrics", () => {
  it("normalises mouth opening and width by eye distance", () => {
    const m = faceFrameMetrics(face({ open: 0.06, width: 0.2 }), {}, 1, 0);
    expect(m.mouthOpen).toBeCloseTo(0.3, 6);
    expect(m.mouthWidth).toBeCloseTo(1.0, 6);
  });
  it("is unaffected by head roll", () => {
    const a = faceFrameMetrics(face({ open: 0.06 }), {}, 1, 0);
    const b = faceFrameMetrics(face({ open: 0.06, rotate: 20 }), {}, 1, 0);
    expect(b.mouthOpen).toBeCloseTo(a.mouthOpen, 6);
    expect(b.cornerHeightDiff).toBeCloseTo(0, 6);
    expect(b.mouthShift).toBeCloseTo(0, 6);
    expect(b.roll).toBeCloseTo(20, 4);
  });
  it("detects uneven mouth corners", () => {
    expect(faceFrameMetrics(face({ cornerDy: 0.02 }), {}, 1, 0).cornerHeightDiff).toBeCloseTo(0.1, 6);
  });
  it("corrects for non-square video", () => {
    // In a 16:9 frame, normalised x spans more pixels; widths must be scaled.
    const m = faceFrameMetrics(face({ open: 0.06 }), {}, 16 / 9, 0);
    expect(m.mouthOpen).toBeCloseTo(0.06 / (0.2 * 16 / 9), 6);
  });
  it("reads blendshapes for rounding and tension", () => {
    const m = faceFrameMetrics(face(), { mouthFunnel: 0.6, mouthPucker: 0.4, browDownLeft: 0.5, browDownRight: 0.3 }, 1, 0);
    expect(m.rounding).toBeCloseTo(0.5, 6);
    expect(m.browDown).toBeCloseTo(0.4, 6);
  });
});

describe("anglesFromMatrix", () => {
  it("recovers yaw from a rotation about the vertical axis", () => {
    const a = (15 * Math.PI) / 180;
    // Column-major rotation about Y.
    const m = [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
    const r = anglesFromMatrix(m);
    expect(r.yaw).toBeCloseTo(15, 4);
    expect(r.pitch).toBeCloseTo(0, 4);
    expect(r.roll).toBeCloseTo(0, 4);
  });
});

function body(shoulderY = 0.8, tiltDy = 0): Pt[] {
  const lm: Pt[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  lm[POSE.earA] = { x: 0.45, y: 0.45, visibility: 0.9 };
  lm[POSE.earB] = { x: 0.55, y: 0.45, visibility: 0.9 };
  lm[POSE.shoulderA] = { x: 0.35, y: shoulderY, visibility: 0.9 };
  lm[POSE.shoulderB] = { x: 0.65, y: shoulderY + tiltDy, visibility: 0.9 };
  return lm;
}

describe("poseFrameMetrics", () => {
  it("measures neck length and shoulder tilt", () => {
    const p = poseFrameMetrics(body(0.75, 0), 1, 0);
    expect(p.visible).toBe(true);
    expect(p.neckLength).toBeCloseTo(0.3 / 0.3, 6);
    expect(Math.abs(poseFrameMetrics(body(0.75, 0.03), 1, 0).shoulderTilt)).toBeGreaterThan(5);
  });
  it("marks hidden shoulders as not visible", () => {
    const lm = body();
    lm[POSE.shoulderA].visibility = 0.1;
    expect(poseFrameMetrics(lm, 1, 0).visible).toBe(false);
  });
});

describe("analyseMouthPixels (experimental)", () => {
  const W = 40, H = 30;
  const skin = { r: 200, g: 150, b: 130 };
  const poly: [number, number][] = [[5, 5], [35, 5], [35, 25], [5, 25]];
  function img(fill: (x: number, y: number) => [number, number, number]) {
    const a = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [r, g, b] = fill(x, y);
      a.set([r, g, b, 255], (y * W + x) * 4);
    }
    return a;
  }
  it("separates cavity, teeth and tongue-coloured tissue", () => {
    // Top third teeth, middle dark cavity, bottom third red tissue (tongue low in the opening).
    const a = img((_, y) => (y < 11 ? [235, 230, 225] : y < 18 ? [30, 15, 15] : [190, 70, 80]));
    const r = analyseMouthPixels(a, W, H, poly, skin)!;
    expect(r.teethFraction).toBeGreaterThan(0.2);
    expect(r.darkFraction).toBeGreaterThan(0.2);
    expect(r.tissueFraction).toBeGreaterThan(0.25);
    expect(r.tissueCentreY!).toBeGreaterThan(0.6);
  });
  it("returns no reading for tiny openings or poor light", () => {
    expect(analyseMouthPixels(img(() => [190, 70, 80]), W, H, [[10, 10], [14, 10], [14, 12], [10, 12]], skin)).toBeNull();
    expect(analyseMouthPixels(img(() => [190, 70, 80]), W, H, poly, { r: 20, g: 15, b: 15 })).toBeNull();
  });
  it("point-in-polygon", () => {
    expect(pointInPolygon(10, 10, poly)).toBe(true);
    expect(pointInPolygon(1, 1, poly)).toBe(false);
  });
});

function ff(o: Partial<FaceFrame> = {}, t = 0): FaceFrame {
  return { t, mouthOpen: 0.05, mouthWidth: 1, rounding: 0.1, jaw: 1.1, cornerHeightDiff: 0, mouthShift: 0, chinShift: 0, yaw: 0, pitch: 0, roll: 0, noseX: 0.5, noseY: 0.5, browDown: 0.05, mouthPress: 0.05, eyeSquint: 0.05, ...o };
}
const pf = (neck: number, t = 0): PoseFrame => ({ t, visible: true, shoulderTilt: 1, neckLength: neck });
const cap = (n: number, f: (i: number) => FaceFrame, neck = 1): PhaseCapture => ({ attempted: n, face: Array.from({ length: n }, (_, i) => f(i)), pose: Array.from({ length: n }, () => pf(neck)), mouth: [] });

describe("summariseVisual", () => {
  const baseline = cap(30, () => ff({ mouthOpen: 0.02 }));
  it("recognises clear vowel shapes and relaxed posture", () => {
    const s = summariseVisual(baseline, {
      AH: cap(30, () => ff({ mouthOpen: 0.5, jaw: 1.3 })),
      EE: cap(30, () => ff({ mouthOpen: 0.2, mouthWidth: 1.2 })),
      OO: cap(30, () => ff({ mouthOpen: 0.15, rounding: 0.6 })),
      EH: cap(30, () => ff({ mouthOpen: 0.3 })),
      OH: cap(30, () => ff({ mouthOpen: 0.35, rounding: 0.4 })),
    });
    expect(s.confidence).toBe("high");
    expect(s.observations.filter((o) => o.tone === "focus")).toHaveLength(0);
    expect(s.vowels.find((v) => v.vowel === "AH")!.jawDrop!).toBeCloseTo(1.3 / 1.1 - 1, 6);
    expect(s.vowels[0].tongueVisible).toBeNull(); // no mouth samples → no reading, never a guess
  });
  it("flags held jaw, unrounded OO, head movement, tension and raised shoulders", () => {
    const s = summariseVisual(baseline, {
      AH: cap(30, (i) => ff({ mouthOpen: 0.2, yaw: i % 2 ? 12 : -12, browDown: 0.5 }), 0.85),
      EE: cap(30, () => ff({ mouthOpen: 0.19, browDown: 0.5 }), 0.85),
      OO: cap(30, () => ff({ mouthOpen: 0.18, rounding: 0.12, browDown: 0.5 }), 0.85),
      EH: cap(30, () => ff({ mouthOpen: 0.2, browDown: 0.5 }), 0.85),
    });
    const text = s.observations.filter((o) => o.tone === "focus").map((o) => o.text).join(" ");
    expect(text).toMatch(/similar mouth opening/);
    expect(text).toMatch(/rounded only slightly/);
    expect(text).toMatch(/head moved/);
    expect(text).toMatch(/tightened/);
    expect(text).toMatch(/shoulders rose/);
    expect(s.confidence).toBe("medium"); // 4 of 5 vowels
  });
  it("accepts a narrower mouth as rounding when the blendshape score stays low", () => {
    const s = summariseVisual(baseline, {
      AH: cap(30, () => ff({ mouthOpen: 0.5 })),
      EE: cap(30, () => ff({ mouthOpen: 0.2, mouthWidth: 1.2 })),
      OO: cap(30, () => ff({ mouthOpen: 0.15, mouthWidth: 0.9, rounding: 0.12 })),
    });
    const text = s.observations.map((o) => o.text).join(" ");
    expect(text).not.toMatch(/rounded only slightly/);
    expect(text).toMatch(/narrowed for OO/);
  });
  it("is honest about poor tracking", () => {
    const poor: PhaseCapture = { attempted: 100, face: Array.from({ length: 20 }, () => ff()), pose: [], mouth: [] };
    expect(summariseVisual(baseline, { AH: poor, EE: poor, OO: poor }).confidence).toBe("insufficient");
  });
});
