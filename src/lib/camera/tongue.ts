/**
 * EXPERIMENTAL visible-tongue estimate.
 *
 * MediaPipe tracks lips, not the tongue. When the mouth is open and well lit,
 * pixels inside the inner-lip contour are classified relative to the singer's
 * own skin colour (sampled from the cheeks):
 *   dark   → open oral cavity (nothing visible)
 *   teeth  → bright, low-saturation
 *   tissue → redder than the skin: visible tongue (or inner lip)
 * The result is "how much of the mouth opening shows tongue-coloured tissue"
 * and roughly where (higher or lower in the opening). It says nothing about the
 * tongue's position behind the teeth or at the back of the mouth, and returns
 * null when the opening is too small or the light too poor to tell.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface MouthPixels {
  pixels: number;
  tissueFraction: number;
  teethFraction: number;
  darkFraction: number;
  /** Vertical centre of visible tissue within the opening: 0 = top, 1 = bottom. */
  tissueCentreY: number | null;
}

export const MIN_MOUTH_PIXELS = 120;

const lum = (c: Rgb) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
const redness = (c: Rgb) => c.r / Math.max(1, c.r + c.g + c.b);

export function pointInPolygon(x: number, y: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Mean colour of a small square patch (pixel coords). */
export function samplePatch(rgba: ArrayLike<number>, width: number, height: number, cx: number, cy: number, r = 3): Rgb | null {
  let n = 0, R = 0, G = 0, B = 0;
  for (let y = Math.max(0, Math.round(cy - r)); y <= Math.min(height - 1, Math.round(cy + r)); y++) {
    for (let x = Math.max(0, Math.round(cx - r)); x <= Math.min(width - 1, Math.round(cx + r)); x++) {
      const i = (y * width + x) * 4;
      R += rgba[i];
      G += rgba[i + 1];
      B += rgba[i + 2];
      n++;
    }
  }
  return n ? { r: R / n, g: G / n, b: B / n } : null;
}

export function analyseMouthPixels(rgba: ArrayLike<number>, width: number, height: number, polygon: [number, number][], skin: Rgb): MouthPixels | null {
  const skinL = lum(skin);
  // Too dark or blown out to judge colour.
  if (skinL < 45 || skinL > 245) return null;
  const xs = polygon.map((p) => p[0]);
  const ys = polygon.map((p) => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(width - 1, Math.ceil(Math.max(...xs)));
  const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(height - 1, Math.ceil(Math.max(...ys)));
  const skinRed = redness(skin);
  let pixels = 0, tissue = 0, teeth = 0, dark = 0, tissueY = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!pointInPolygon(x + 0.5, y + 0.5, polygon)) continue;
      const i = (y * width + x) * 4;
      const c = { r: rgba[i], g: rgba[i + 1], b: rgba[i + 2] };
      const L = lum(c);
      pixels++;
      if (L < 0.35 * skinL) dark++;
      else if (L > 0.85 * skinL && Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 40) teeth++;
      else if (redness(c) > skinRed + 0.04) {
        tissue++;
        tissueY += (y - y0) / Math.max(1, y1 - y0);
      }
    }
  }
  if (pixels < MIN_MOUTH_PIXELS) return null;
  return { pixels, tissueFraction: tissue / pixels, teethFraction: teeth / pixels, darkFraction: dark / pixels, tissueCentreY: tissue ? tissueY / tissue : null };
}
