/**
 * Lazy MediaPipe loader. Assets are self-hosted under /mediapipe (see
 * scripts/fetch-mediapipe.mjs), so no third-party CDN is contacted. The
 * library is imported dynamically so it only loads on camera pages.
 */
import type { FaceLandmarker, PoseLandmarker } from "@mediapipe/tasks-vision";

export interface Vision {
  face: FaceLandmarker;
  /** Null if the pose model couldn't load; posture is then reported as unavailable. */
  pose: PoseLandmarker | null;
  delegate: "GPU" | "CPU";
}

let pending: Promise<Vision> | null = null;

export function loadVision(): Promise<Vision> {
  pending ??= (async () => {
    const { FilesetResolver, FaceLandmarker, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
    const makeFace = (delegate: "GPU" | "CPU") =>
      FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/mediapipe/models/face_landmarker.task", delegate },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
    let delegate: "GPU" | "CPU" = "GPU";
    let face: FaceLandmarker;
    try {
      face = await makeFace("GPU");
    } catch {
      delegate = "CPU";
      face = await makeFace("CPU");
    }
    let pose: PoseLandmarker | null = null;
    try {
      pose = await PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/mediapipe/models/pose_landmarker_lite.task", delegate },
        runningMode: "VIDEO",
        numPoses: 1,
      });
    } catch {
      pose = null;
    }
    return { face, pose, delegate };
  })().catch((e) => {
    pending = null; // allow retry
    throw e;
  });
  return pending;
}
