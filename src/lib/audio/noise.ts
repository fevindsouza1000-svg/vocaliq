import type { AnalysisEngine } from "./engine";
import { toDbfs, classifyNoiseFloor, type RoomNoise } from "./level";

/**
 * Listens for `seconds` and returns the median frame level as the room's
 * noise floor (median is robust to a cough or click). Null if too few frames.
 */
export async function measureNoiseFloor(engine: AnalysisEngine, seconds = 3, onTick?: (secondsLeft: number) => void): Promise<{ dbfs: number; noiseClass: RoomNoise } | null> {
  const levels: number[] = [];
  const unsub = engine.subscribe((s) => levels.push(s.frame.rms));
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const iv = setInterval(() => {
      const left = seconds - (performance.now() - t0) / 1000;
      if (left <= 0) {
        clearInterval(iv);
        resolve();
      } else onTick?.(Math.ceil(left));
    }, 100);
  });
  unsub();
  if (levels.length < 10) return null;
  levels.sort((a, b) => a - b);
  const dbfs = Math.round(toDbfs(levels[levels.length >> 1]) * 10) / 10;
  return { dbfs, noiseClass: classifyNoiseFloor(dbfs) };
}
