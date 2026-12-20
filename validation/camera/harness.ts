/**
 * Browser harness: runs the app's own camera code (loadVision + faceFrameMetrics,
 * called exactly as VisualExercise does) on a sequence of video frames.
 * Bundled by validation/camera/run.cjs with esbuild; served with public/mediapipe.
 */
import { loadVision } from "@/lib/camera/landmarks";
import { faceFrameMetrics, type FaceFrame, type Pt } from "@/lib/camera/metrics";

declare global {
  interface Window {
    analyseFrames: (urls: string[], fps: number, t0ms: number) => Promise<(FaceFrame | null)[]>;
  }
}

window.analyseFrames = async (urls, fps, t0ms) => {
  const vision = await loadVision("CPU"); // headless browsers have no GPU
  const out: (FaceFrame | null)[] = [];
  // One reused canvas: passing a fresh ImageBitmap per frame leaked inside MediaPipe
  // (detection stopped after ~4,800 frames). The app's live <video> path does not leak
  // (validation/camera/stream-test.cjs: 15,000 frames, 100% detected).
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  for (let i = 0; i < urls.length; i++) {
    const img = new Image();
    try {
      img.src = urls[i];
      await img.decode();
    } catch {
      out.push(null); // unreadable frame: counted as not tracked
      continue;
    }
    if (canvas.width !== img.naturalWidth) canvas.width = img.naturalWidth;
    if (canvas.height !== img.naturalHeight) canvas.height = img.naturalHeight;
    ctx.drawImage(img, 0, 0);
    const ts = t0ms + (i * 1000) / fps; // VIDEO mode needs increasing timestamps
    const res = vision.face.detectForVideo(canvas, ts);
    const lm = res.faceLandmarks?.[0] as Pt[] | undefined;
    if (!lm) {
      out.push(null);
    } else {
      const blend: Record<string, number> = {};
      res.faceBlendshapes?.[0]?.categories.forEach((c) => (blend[c.categoryName] = c.score));
      out.push(faceFrameMetrics(lm, blend, canvas.width / canvas.height, i / fps, res.facialTransformationMatrixes?.[0]?.data));
    }
  }
  return out;
};

declare global {
  interface Window {
    streamTest: (frames: number) => Promise<{ frame: number; detected: number }[]>;
  }
}

/** Long-run check of the app's live path: camera stream → <video> → detectForVideo(video, performance.now()). */
window.streamTest = async (total) => {
  const vision = await loadVision("CPU");
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.srcObject = await navigator.mediaDevices.getUserMedia({ video: true });
  await v.play();
  const log: { frame: number; detected: number }[] = [];
  let detected = 0;
  let lastTs = -1;
  for (let n = 1; n <= total; n++) {
    await new Promise((r) => requestAnimationFrame(r));
    let ts = performance.now();
    if (ts <= lastTs) ts = lastTs + 1;
    lastTs = ts;
    if (vision.face.detectForVideo(v, ts).faceLandmarks?.[0]) detected++;
    if (n % 500 === 0) {
      log.push({ frame: n, detected });
      detected = 0;
    }
  }
  return log;
};
