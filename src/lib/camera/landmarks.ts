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

const pending: Partial<Record<"GPU" | "CPU", Promise<Vision>>> = {};

/** @param prefer "CPU" forces CPU inference (fallback for devices whose GPU path fails at run time). */
export function loadVision(prefer: "GPU" | "CPU" = "GPU"): Promise<Vision> {
  pending[prefer] ??= (async () => {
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
    let delegate: "GPU" | "CPU" = prefer;
    let face: FaceLandmarker;
    try {
      face = await makeFace(prefer);
    } catch {
      if (prefer === "CPU") throw new Error("Face tracking unavailable");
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
    delete pending[prefer]; // allow retry
    throw e;
  });
  return pending[prefer]!;
}
