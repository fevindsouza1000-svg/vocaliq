/**
 * Self-hosts MediaPipe for the camera analysis (no third-party CDN at runtime):
 *  - copies the vision WASM runtime from node_modules into public/mediapipe/wasm
 *  - downloads the face and pose landmarker models into public/mediapipe/models
 * Runs automatically before `dev` and `build`. Safe to re-run (skips existing files).
 */
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const wasmSrc = path.join(root, "node_modules/@mediapipe/tasks-vision/wasm");
const wasmDst = path.join(root, "public/mediapipe/wasm");
const modelDst = path.join(root, "public/mediapipe/models");
mkdirSync(wasmDst, { recursive: true });
mkdirSync(modelDst, { recursive: true });

for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  const src = path.join(wasmSrc, f);
  const dst = path.join(wasmDst, f);
  if (!existsSync(dst) || statSync(dst).size !== statSync(src).size) copyFileSync(src, dst);
}

const MODELS = {
  "face_landmarker.task": "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
  "pose_landmarker_lite.task": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
};
for (const [name, url] of Object.entries(MODELS)) {
  const dst = path.join(modelDst, name);
  if (existsSync(dst) && statSync(dst).size > 100_000) continue;
  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`[mediapipe] could not download ${name} (${res.status}). Camera analysis will report the model as unavailable.`);
    continue;
  }
  writeFileSync(dst, Buffer.from(await res.arrayBuffer()));
  console.log(`[mediapipe] downloaded ${name}`);
}
