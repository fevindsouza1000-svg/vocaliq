/**
 * Visible-technique geometry from MediaPipe landmarks. Pure functions.
 *
 * Everything here describes what is VISIBLE on the outside of the face and
 * upper body. Nothing infers internal anatomy (tongue root, soft palate,
 * larynx, vocal folds). Distances are normalised by the distance between the
 * outer eye corners, so results don't depend on how close the singer sits.
 */

export interface Pt {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/** MediaPipe Face Mesh indices used here. */
export const FACE = {
  upperInnerLip: 13,
  lowerInnerLip: 14,
  mouthCornerA: 61,
  mouthCornerB: 291,
  eyeOuterA: 33,
  eyeOuterB: 263,
  noseTip: 1,
  chin: 152,
  cheekA: 50,
  cheekB: 280,
} as const;

export const INNER_LIP_CONTOUR = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];

/** MediaPipe Pose indices. */
export const POSE = { nose: 0, earA: 7, earB: 8, shoulderA: 11, shoulderB: 12 } as const;

export interface FaceFrame {
  t: number;
  mouthOpen: number; // inner-lip gap / eye distance
  mouthWidth: number; // corner distance / eye distance
  rounding: number; // 0..1 from funnel + pucker blendshapes
  jaw: number; // nose-tip-to-chin / eye distance
  cornerHeightDiff: number; // |left vs right corner height| / eye distance (roll-corrected)
  mouthShift: number; // mouth centre offset from facial midline / eye distance (signed)
  chinShift: number; // chin offset from facial midline / eye distance (signed)
  yaw: number; // degrees
  pitch: number;
  roll: number;
  noseX: number; // normalised image coords
  noseY: number;
  browDown: number; // 0..1
  mouthPress: number;
  eyeSquint: number;
}

export interface PoseFrame {
  t: number;
  visible: boolean;
  shoulderTilt: number; // degrees
  /** Vertical ear-to-shoulder distance / shoulder width — shrinks when shoulders rise. */
  neckLength: number;
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Rotation angles (degrees) from MediaPipe's column-major 4×4 facial transformation matrix. */
export function anglesFromMatrix(m: ArrayLike<number>): { yaw: number; pitch: number; roll: number } {
  const r00 = m[0], r10 = m[1], r20 = m[2], r21 = m[6], r22 = m[10];
  const deg = 180 / Math.PI;
  return {
    pitch: Math.atan2(r21, r22) * deg,
    yaw: Math.asin(Math.max(-1, Math.min(1, -r20))) * deg,
    roll: Math.atan2(r10, r00) * deg,
  };
}

/**
 * @param lm 478 normalised landmarks
 * @param blend blendshape scores by category name
 * @param aspect image width / height (corrects non-square normalised coords)
 */
export function faceFrameMetrics(lm: Pt[], blend: Record<string, number>, aspect: number, t: number, matrix?: ArrayLike<number>): FaceFrame {
  const P = (i: number): Pt => ({ x: lm[i].x * aspect, y: lm[i].y });
  const eA = P(FACE.eyeOuterA), eB = P(FACE.eyeOuterB);
  const io = dist(eA, eB) || 1e-6;
  // Remove head roll so left/right comparisons are fair.
  const theta = Math.atan2(eB.y - eA.y, eB.x - eA.x);
  const c = Math.cos(-theta), s = Math.sin(-theta);
  const R = (p: Pt): Pt => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c });
  const rA = R(eA), rB = R(eB);
  const mid = (rA.x + rB.x) / 2;
  const cA = R(P(FACE.mouthCornerA)), cB = R(P(FACE.mouthCornerB));
  const chin = R(P(FACE.chin));
  const b = (k: string) => blend[k] ?? 0;
  const angles = matrix ? anglesFromMatrix(matrix) : { yaw: 0, pitch: 0, roll: (theta * 180) / Math.PI };
  return {
    t,
    mouthOpen: dist(P(FACE.upperInnerLip), P(FACE.lowerInnerLip)) / io,
    mouthWidth: dist(P(FACE.mouthCornerA), P(FACE.mouthCornerB)) / io,
    rounding: Math.min(1, (b("mouthFunnel") + b("mouthPucker")) / 2 + 0),
    jaw: dist(P(FACE.noseTip), P(FACE.chin)) / io,
    cornerHeightDiff: Math.abs(cA.y - cB.y) / io,
    mouthShift: ((cA.x + cB.x) / 2 - mid) / io,
    chinShift: (chin.x - mid) / io,
    ...angles,
    noseX: lm[FACE.noseTip].x,
    noseY: lm[FACE.noseTip].y,
    browDown: (b("browDownLeft") + b("browDownRight")) / 2,
    mouthPress: (b("mouthPressLeft") + b("mouthPressRight")) / 2,
    eyeSquint: (b("eyeSquintLeft") + b("eyeSquintRight")) / 2,
  };
}

export function poseFrameMetrics(lm: Pt[], aspect: number, t: number): PoseFrame {
  const P = (i: number): Pt => ({ x: lm[i].x * aspect, y: lm[i].y, visibility: lm[i].visibility });
  const sA = P(POSE.shoulderA), sB = P(POSE.shoulderB), eA = P(POSE.earA), eB = P(POSE.earB);
  const visible = Math.min(sA.visibility ?? 1, sB.visibility ?? 1) > 0.5 && Math.min(eA.visibility ?? 1, eB.visibility ?? 1) > 0.3;
  const width = dist(sA, sB) || 1e-6;
  let tilt = (Math.atan2(sB.y - sA.y, sB.x - sA.x) * 180) / Math.PI;
  if (tilt > 90) tilt -= 180;
  if (tilt < -90) tilt += 180;
  return { t, visible, shoulderTilt: tilt, neckLength: ((sA.y + sB.y) / 2 - (eA.y + eB.y) / 2) / width };
}
