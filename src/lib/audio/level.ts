/** Signal level helpers. Pure functions. */

export function rms(buf: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / Math.max(1, buf.length));
}

export function peak(buf: ArrayLike<number>): number {
  let p = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > p) p = a;
  }
  return p;
}

/** Linear amplitude → dBFS. Silence is clamped to `floor`. */
export function toDbfs(amplitude: number, floor = -100): number {
  if (amplitude <= 0) return floor;
  return Math.max(floor, 20 * Math.log10(amplitude));
}

export type RoomNoise = "quiet" | "moderate" | "noisy";

/**
 * Classify a measured background noise floor (dBFS RMS, mic processing off).
 * Thresholds are pragmatic starting points and will be tuned with real
 * recordings (see docs/ARCHITECTURE.md, QA phase).
 */
export function classifyNoiseFloor(dbfs: number): RoomNoise {
  if (dbfs < -60) return "quiet";
  if (dbfs < -45) return "moderate";
  return "noisy";
}

/** Fraction of samples at or above full scale — indicates input clipping. */
export function clippingRatio(buf: ArrayLike<number>, threshold = 0.99): number {
  let n = 0;
  for (let i = 0; i < buf.length; i++) if (Math.abs(buf[i]) >= threshold) n++;
  return n / Math.max(1, buf.length);
}
