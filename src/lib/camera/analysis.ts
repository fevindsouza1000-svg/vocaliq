/**
 * Summarises the guided vowel exercise (AH, EE, OO, EH, OH) against a relaxed
 * baseline. Observations describe visible movement only and carry a
 * tracking-quality confidence.
 */
import type { ConfidenceLevel } from "@/lib/analysis/confidence";
import { mean, median, sd } from "@/lib/analysis/stats";
import type { FaceFrame, PoseFrame } from "./metrics";
import type { MouthPixels } from "./tongue";

export const VOWELS = ["AH", "EE", "OO", "EH", "OH"] as const;
export type Vowel = (typeof VOWELS)[number];

export interface PhaseCapture {
  /** Frames attempted (camera frames analysed). */
  attempted: number;
  face: FaceFrame[];
  pose: PoseFrame[];
  mouth: (MouthPixels | null)[];
}

export interface VowelSummary {
  vowel: Vowel;
  tracked: number; // fraction of frames with a face
  mouthOpen: number | null;
  mouthWidth: number | null;
  rounding: number | null;
  /** Jaw drop vs relaxed baseline (fraction, e.g. 0.12 = 12% longer nose-to-chin). */
  jawDrop: number | null;
  /** Fraction of the opening showing tongue-coloured tissue; null = not visible / no reading. */
  tongueVisible: number | null;
  tongueCentreY: number | null;
}

export interface VisualObservation {
  area: "articulation" | "posture";
  tone: "good" | "ok" | "focus";
  text: string;
}

export interface VisualSummary {
  createdAt: string;
  confidence: ConfidenceLevel;
  trackingQuality: number;
  vowels: VowelSummary[];
  headMovementDeg: number | null;
  chinLiftDeg: number | null;
  tensionIncrease: number | null;
  mouthShift: number | null;
  shoulderRise: number | null; // fraction of baseline neck length lost while singing
  shoulderTilt: number | null;
  observations: VisualObservation[];
}

const med = (xs: number[]) => (xs.length ? median(xs) : null);

export function summariseVowel(vowel: Vowel, c: PhaseCapture, baselineJaw: number | null): VowelSummary {
  const f = c.face;
  const jaw = med(f.map((x) => x.jaw));
  const mouth = c.mouth.filter((m): m is MouthPixels => m !== null);
  // Tongue reading only when the opening was measurable in at least a third of sampled frames.
  const tongueOk = c.mouth.length > 0 && mouth.length / c.mouth.length >= 0.33;
  const centres = mouth.map((m) => m.tissueCentreY).filter((y): y is number => y !== null);
  return {
    vowel,
    tracked: c.attempted ? f.length / c.attempted : 0,
    mouthOpen: med(f.map((x) => x.mouthOpen)),
    mouthWidth: med(f.map((x) => x.mouthWidth)),
    rounding: med(f.map((x) => x.rounding)),
    jawDrop: jaw !== null && baselineJaw ? jaw / baselineJaw - 1 : null,
    tongueVisible: tongueOk ? median(mouth.map((m) => m.tissueFraction)) : null,
    tongueCentreY: tongueOk && centres.length ? median(centres) : null,
  };
}

export function summariseVisual(baseline: PhaseCapture, vowels: Partial<Record<Vowel, PhaseCapture>>): VisualSummary {
  const obs: VisualObservation[] = [];
  const baseJaw = med(baseline.face.map((f) => f.jaw));
  const vs = VOWELS.filter((v) => vowels[v]).map((v) => summariseVowel(v, vowels[v]!, baseJaw));
  const allSinging = VOWELS.flatMap((v) => vowels[v]?.face ?? []);
  const attempted = baseline.attempted + VOWELS.reduce((n, v) => n + (vowels[v]?.attempted ?? 0), 0);
  const trackingQuality = attempted ? (baseline.face.length + allSinging.length) / attempted : 0;
  const confidence: ConfidenceLevel = trackingQuality < 0.4 || vs.length < 3 || baseline.face.length < 10 ? "insufficient" : trackingQuality >= 0.9 && vs.length === 5 ? "high" : trackingQuality >= 0.7 ? "medium" : "low";

  const get = (v: Vowel) => vs.find((x) => x.vowel === v);
  const ah = get("AH"), ee = get("EE"), oo = get("OO");

  // Vowel differentiation (visible articulation).
  if (ah?.mouthOpen != null && ee?.mouthOpen != null) {
    if (ah.mouthOpen < ee.mouthOpen * 1.25) obs.push({ area: "articulation", tone: "focus", text: "AH and EE had a similar mouth opening. Let the jaw release a little further for AH — a relaxed drop, not a forced one." });
    else obs.push({ area: "articulation", tone: "good", text: "Clear difference in mouth opening between AH and EE." });
  }
  if (oo?.rounding != null) {
    const others = vs.filter((x) => x.vowel !== "OO" && x.rounding != null).map((x) => x.rounding!);
    // Two signals of rounding: MediaPipe's funnel/pucker score, and a narrower mouth than on EE.
    // On real talkers (docs/validation/camera.md) mouth width separated /u/ from /i/ far more
    // reliably than the blendshape score, so "only slightly" is said only when neither shows it.
    const blendRounded = others.length > 0 && oo.rounding - mean(others) >= 0.1;
    const narrower = oo.mouthWidth != null && ee?.mouthWidth != null && oo.mouthWidth < ee.mouthWidth * 0.95;
    if (blendRounded) obs.push({ area: "articulation", tone: "good", text: "Lips rounded clearly for OO." });
    else if (narrower) obs.push({ area: "articulation", tone: "good", text: "Your mouth narrowed for OO, a visible sign of lip rounding." });
    else if (others.length) obs.push({ area: "articulation", tone: "focus", text: "Lips rounded only slightly for OO. Gently bring the lips forward, as if about to whistle." });
  }
  const opens = vs.map((x) => x.mouthOpen).filter((x): x is number => x !== null);
  if (opens.length >= 4 && Math.max(...opens) - Math.min(...opens) < 0.08) obs.push({ area: "articulation", tone: "focus", text: "Mouth shape changed very little between vowels, which can be a visible sign of a held jaw. Try the vowels slowly in a mirror." });

  // Head movement and chin lift.
  let headMovementDeg: number | null = null;
  let chinLiftDeg: number | null = null;
  if (allSinging.length >= 10) {
    headMovementDeg = Math.max(sd(allSinging.map((f) => f.yaw)), sd(allSinging.map((f) => f.pitch)), sd(allSinging.map((f) => f.roll)));
    if (headMovementDeg > 6) obs.push({ area: "posture", tone: "focus", text: `Your head moved noticeably while singing (about ±${headMovementDeg.toFixed(0)}°). A still, balanced head helps the voice stay free.` });
    else obs.push({ area: "posture", tone: "good", text: "Head stayed steady while singing." });
    if (baseline.face.length >= 5) {
      // MediaPipe pitch sign: raising the chin decreases pitch on the default camera orientation; report magnitude of change.
      chinLiftDeg = Math.abs(median(allSinging.map((f) => f.pitch)) - median(baseline.face.map((f) => f.pitch)));
      if (chinLiftDeg > 8) obs.push({ area: "posture", tone: "focus", text: `Your head angle changed by about ${chinLiftDeg.toFixed(0)}° from your relaxed position while singing — often a lifted chin reaching for notes. Keep the head level.` });
    }
  }

  // Visible tension (blendshapes relative to the singer's own relaxed face).
  let tensionIncrease: number | null = null;
  if (allSinging.length >= 10 && baseline.face.length >= 5) {
    const t = (fs: FaceFrame[]) => mean(fs.map((f) => Math.max(f.browDown, f.mouthPress, f.eyeSquint)));
    tensionIncrease = t(allSinging) - t(baseline.face);
    if (tensionIncrease > 0.15) obs.push({ area: "articulation", tone: "focus", text: "Brow, eye or lip muscles tightened while singing compared with your relaxed face. Try a soft, slightly smiling eye expression and loose lips." });
  }

  // Symmetry.
  let mouthShift: number | null = null;
  if (allSinging.length >= 10) {
    mouthShift = median(allSinging.map((f) => Math.max(Math.abs(f.mouthShift), Math.abs(f.chinShift))));
    if (mouthShift > 0.08) obs.push({ area: "articulation", tone: "ok", text: "The jaw or mouth sat slightly to one side while singing. Small asymmetries are normal; notice whether it feels effortful." });
  }

  // Posture (pose landmarks).
  let shoulderRise: number | null = null;
  let shoulderTilt: number | null = null;
  const bp = baseline.pose.filter((p) => p.visible);
  const sp = VOWELS.flatMap((v) => vowels[v]?.pose ?? []).filter((p) => p.visible);
  if (bp.length >= 5 && sp.length >= 10) {
    shoulderRise = 1 - median(sp.map((p) => p.neckLength)) / median(bp.map((p) => p.neckLength));
    shoulderTilt = median(sp.map((p) => Math.abs(p.shoulderTilt)));
    if (shoulderRise > 0.08) obs.push({ area: "posture", tone: "focus", text: "Your shoulders rose while singing. Let the breath expand the belly and sides, keeping the shoulders easy and low." });
    else obs.push({ area: "posture", tone: "good", text: "Shoulders stayed relaxed while singing." });
    if (shoulderTilt > 5) obs.push({ area: "posture", tone: "ok", text: `Your shoulders were tilted by about ${shoulderTilt.toFixed(0)}°. Check that you're standing or sitting evenly.` });
  } else {
    obs.push({ area: "posture", tone: "ok", text: "Shoulders weren't clearly visible, so posture wasn't assessed. Sit a little further back next time." });
  }

  return { createdAt: new Date().toISOString(), confidence, trackingQuality, vowels: vs, headMovementDeg, chinLiftDeg, tensionIncrease, mouthShift, shoulderRise, shoulderTilt, observations: obs };
}
