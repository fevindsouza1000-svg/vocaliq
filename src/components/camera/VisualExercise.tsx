"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, Play, Square } from "lucide-react";
import { useCamera } from "@/hooks/useCamera";
import { loadVision, type Vision } from "@/lib/camera/landmarks";
import { faceFrameMetrics, poseFrameMetrics, INNER_LIP_CONTOUR, FACE, POSE, type FaceFrame, type Pt } from "@/lib/camera/metrics";
import { analyseMouthPixels, samplePatch } from "@/lib/camera/tongue";
import { summariseVisual, VOWELS, type PhaseCapture, type VisualSummary, type Vowel } from "@/lib/camera/analysis";
import { sleep } from "@/lib/exercises/build";
import { Button, Card, CardTitle, Notice, Pill, cx } from "@/components/ui/primitives";
import { ConfidenceBadge, ScrollHere } from "@/components/exercises/parts";
import { PermissionError } from "@/components/media/PermissionError";

type Phase = { kind: "idle" } | { kind: "baseline"; left: number } | { kind: "ready"; vowel: Vowel; left: number } | { kind: "capture"; vowel: Vowel; left: number } | { kind: "done" };

const VOWEL_HINT: Record<Vowel, string> = { AH: "as in “father”", EE: "as in “see”", OO: "as in “moon”", EH: "as in “bed”", OH: "as in “go”" };
const CAPTURE_SEC = 3;
const READY_SEC = 2;
const BASELINE_SEC = 3;
const MOUTH_SAMPLE_OPEN = 0.12;

const emptyCapture = (): PhaseCapture => ({ attempted: 0, face: [], pose: [], mouth: [] });

/** Guided camera exercise: relaxed baseline, then five sung vowels. Frames are analysed in the browser and discarded. */
export function VisualExercise({ onComplete, continueLabel = "Use this & continue" }: { onComplete?: (s: VisualSummary | null) => void; continueLabel?: string }) {
  const cam = useCamera("Visual technique exercise");
  const video = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null);
  const [vision, setVision] = useState<Vision | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [live, setLive] = useState<{ face: boolean; open: number; shoulders: boolean | null }>({ face: false, open: 0, shoulders: null });
  const [summary, setSummary] = useState<VisualSummary | null>(null);
  const target = useRef<PhaseCapture | null>(null);
  const run = useRef(0);

  // Attach stream.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.srcObject = cam.session?.stream ?? null;
    if (cam.session) void v.play().catch(() => {});
  }, [cam.session]);

  // Load models once the camera is on.
  useEffect(() => {
    if (cam.status !== "live" || vision || loading) return;
    queueMicrotask(() => setLoading(true));
    loadVision()
      .then(setVision)
      .catch(() => setLoadError("The face-tracking model couldn't load in this browser. Try a current Chrome, Edge, Safari or Firefox."))
      .finally(() => setLoading(false));
  }, [cam.status, vision, loading]);

  // Analysis loop.
  useEffect(() => {
    if (!vision || cam.status !== "live") return;
    let raf = 0;
    let n = 0;
    let lastTs = 0;
    let failures = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const v = video.current;
      if (!v || v.readyState < 2 || !v.videoWidth) return;
      const ts = performance.now();
      if (ts - lastTs < 30) return; // ~30 fps is plenty
      lastTs = ts;
      n++;
      const aspect = v.videoWidth / v.videoHeight;
      const cap = target.current;
      if (cap) cap.attempted++;
      let res: ReturnType<typeof vision.face.detectForVideo>;
      try {
        res = vision.face.detectForVideo(v, ts);
        failures = 0;
      } catch {
        // Some devices' GPU path fails at run time: fall back to CPU, then give up honestly.
        if (++failures === 5) {
          cancelAnimationFrame(raf);
          if (vision.delegate === "GPU") loadVision("CPU").then(setVision).catch(() => setLoadError("Face tracking isn't working on this device. Try a different browser or device."));
          else setLoadError("Face tracking isn't working on this device. Try a different browser or device.");
        }
        return;
      }
      const lm = res.faceLandmarks?.[0] as Pt[] | undefined;
      let frame: FaceFrame | null = null;
      if (lm) {
        const blend: Record<string, number> = {};
        res.faceBlendshapes?.[0]?.categories.forEach((c) => (blend[c.categoryName] = c.score));
        frame = faceFrameMetrics(lm, blend, aspect, ts / 1000, res.facialTransformationMatrixes?.[0]?.data);
        if (cap) cap.face.push(frame);
        // Experimental tongue sampling: every 4th frame while the mouth is open.
        if (cap && n % 4 === 0) cap.mouth.push(frame.mouthOpen >= MOUTH_SAMPLE_OPEN ? sampleMouth(v, lm, scratch) : null);
      }
      drawFace(overlay.current, lm ?? null);
      let shoulders: boolean | null = null;
      if (vision.pose && n % 2 === 0) {
        let pr: ReturnType<NonNullable<typeof vision.pose>["detectForVideo"]> | null = null;
        try {
          pr = vision.pose.detectForVideo(v, ts);
        } catch {
          pr = null; // posture is optional; face analysis continues
        }
        const pl = pr?.landmarks?.[0] as Pt[] | undefined;
        if (pl) {
          const p = poseFrameMetrics(pl, aspect, ts / 1000);
          shoulders = p.visible;
          if (cap) cap.pose.push(p);
          drawPose(overlay.current, pl);
        }
      }
      if (n % 6 === 0) setLive((s) => ({ face: !!lm, open: frame?.mouthOpen ?? 0, shoulders: shoulders ?? s.shoulders }));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [vision, cam.status]);

  async function countdown(seconds: number, set: (left: number) => void, id: number) {
    for (let l = seconds; l > 0; l--) {
      if (run.current !== id) return false;
      set(l);
      await sleep(1000);
    }
    return run.current === id;
  }

  async function start() {
    const id = ++run.current;
    setSummary(null);
    const baseline = emptyCapture();
    target.current = baseline;
    if (!(await countdown(BASELINE_SEC, (left) => setPhase({ kind: "baseline", left }), id))) return;
    const vowels: Partial<Record<Vowel, PhaseCapture>> = {};
    for (const vowel of VOWELS) {
      target.current = null;
      if (!(await countdown(READY_SEC, (left) => setPhase({ kind: "ready", vowel, left }), id))) return;
      const c = emptyCapture();
      target.current = c;
      if (!(await countdown(CAPTURE_SEC, (left) => setPhase({ kind: "capture", vowel, left }), id))) return;
      vowels[vowel] = c;
    }
    target.current = null;
    setSummary(summariseVisual(baseline, vowels));
    setPhase({ kind: "done" });
    cam.stop(); // camera off as soon as it's no longer needed
  }

  function cancel() {
    run.current++;
    target.current = null;
    setPhase({ kind: "idle" });
  }

  const running = phase.kind !== "idle" && phase.kind !== "done";

  return (
    <div className="flex flex-col gap-5">
      {phase.kind !== "done" && (
        <Card flush className="overflow-hidden">
          <div className="relative aspect-video w-full bg-ink-950">
            <video ref={video} muted playsInline className="h-full w-full -scale-x-100 object-cover" aria-label="Camera preview (mirrored)" />
            <canvas ref={overlay} className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100" aria-hidden />
            {cam.status !== "live" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <Camera size={28} strokeWidth={1.4} className="text-paper-faint" />
                <p className="max-w-sm text-sm text-paper-mute">The camera turns on only when you press Start and turns off as soon as the exercise ends. Frames are analysed on this device and never recorded.</p>
                <Button onClick={cam.start} disabled={cam.status === "starting"}>
                  <Camera size={16} /> {cam.status === "starting" ? "Waiting for permission…" : "Start camera"}
                </Button>
              </div>
            )}
            {cam.status === "live" && (
              <>
                <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-ink-950/80 px-2.5 py-1 text-[11px] text-paper">
                  <span className="rec-dot h-1.5 w-1.5 rounded-full bg-rec" /> Camera on · analysed locally
                </span>
                <div className="absolute right-3 top-3 flex gap-1.5">
                  <Pill tone={live.face ? "tune" : "off"}>{live.face ? "Face tracked" : "No face"}</Pill>
                  {vision?.pose && <Pill tone={live.shoulders ? "tune" : "neutral"}>{live.shoulders ? "Shoulders visible" : "Shoulders not visible"}</Pill>}
                </div>
                {(phase.kind === "ready" || phase.kind === "capture" || phase.kind === "baseline") && (
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-ink-950/90 to-transparent p-5">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.18em] text-paper-mute">{phase.kind === "baseline" ? "Relax — mouth closed, look at the camera" : phase.kind === "ready" ? "Get ready to sing" : "Sing and hold"}</p>
                      <p className="font-display text-6xl text-paper">{phase.kind === "baseline" ? "Rest" : phase.vowel}</p>
                      {phase.kind !== "baseline" && <p className="text-sm text-paper-dim">{VOWEL_HINT[phase.vowel]}</p>}
                    </div>
                    <span className={cx("font-mono text-5xl tabular", phase.kind === "capture" ? "text-rec" : "text-paper-mute")}>{phase.left}</span>
                  </div>
                )}
              </>
            )}
          </div>
          {cam.status === "live" && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <p className="text-sm text-paper-dim">
                {loading ? "Loading face tracking (first time can take a few seconds)…" : vision ? `Face, eye line and shoulders are tracked live${vision.delegate === "CPU" ? " (CPU mode)" : ""}.` : ""}
              </p>
              <div className="flex gap-2">
                {running ? (
                  <Button variant="secondary" onClick={cancel}>
                    <Square size={13} /> Cancel
                  </Button>
                ) : (
                  <Button onClick={start} disabled={!vision || !live.face}>
                    <Play size={14} /> Start exercise
                  </Button>
                )}
                <Button variant="ghost" onClick={cam.stop}>
                  Stop camera
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
      {cam.error && <PermissionError kind="camera" error={cam.error} />}
      {loadError && <Notice tone="warn">{loadError}</Notice>}
      {cam.status === "live" && vision && !live.face && !running && <Notice>No face detected yet. Face the camera with light in front of you, about an arm&apos;s length away.</Notice>}

      {summary && <VisualResults s={summary} onContinue={onComplete ? () => onComplete(summary) : undefined} continueLabel={continueLabel} onRetry={() => (setPhase({ kind: "idle" }), setSummary(null))} />}
    </div>
  );
}

function VisualResults({ s, onContinue, continueLabel, onRetry }: { s: VisualSummary; onContinue?: () => void; continueLabel: string; onRetry: () => void }) {
  const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);
  const num = (x: number | null) => (x === null ? "—" : x.toFixed(2));
  return (
    <Card>
      <ScrollHere />
      <CardTitle aside={<ConfidenceBadge c={{ level: s.confidence, reasons: [] }} />}>Visible technique</CardTitle>
      <p className="mb-4 text-xs text-paper-mute">Face tracked in {Math.round(s.trackingQuality * 100)}% of frames. These are observations of visible movement only — the camera can&apos;t see inside your mouth or throat.</p>
      <div className="mb-5 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.14em] text-paper-mute">
            <tr>
              <th className="py-2 font-normal">Vowel</th>
              <th className="py-2 font-normal">Mouth opening</th>
              <th className="py-2 font-normal">Width</th>
              <th className="py-2 font-normal">Lip rounding</th>
              <th className="py-2 font-normal">Jaw drop</th>
              <th className="py-2 font-normal">
                Visible tongue <Pill className="ml-1">Experimental</Pill>
              </th>
            </tr>
          </thead>
          <tbody className="font-mono text-paper-dim tabular">
            {s.vowels.map((v) => (
              <tr key={v.vowel} className="border-t border-ink-700/70">
                <td className="py-2 font-display text-lg text-paper">{v.vowel}</td>
                <td className="py-2">{num(v.mouthOpen)}</td>
                <td className="py-2">{num(v.mouthWidth)}</td>
                <td className="py-2">{num(v.rounding)}</td>
                <td className="py-2">{pct(v.jawDrop)}</td>
                <td className="py-2 font-sans text-xs">{v.tongueVisible === null ? "No reading" : v.tongueVisible > 0.25 ? `Visible (${pct(v.tongueVisible)} of opening, ${v.tongueCentreY !== null && v.tongueCentreY > 0.55 ? "low" : "high"})` : "Not visible"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mb-5 space-y-2.5">
        {s.observations.map((o) => (
          <li key={o.text} className="flex gap-3 text-sm leading-relaxed text-paper-dim">
            <span className={cx("mt-2 h-1.5 w-1.5 shrink-0 rounded-full", o.tone === "good" ? "bg-tune" : o.tone === "focus" ? "bg-warn" : "bg-paper-mute")} aria-hidden />
            {o.text}
          </li>
        ))}
      </ul>
      <p className="mb-5 rounded-xl border border-ink-600 p-3 text-xs text-paper-mute">
        Opening and width are relative to the distance between your eyes. Visible-tongue readings are an experimental colour estimate inside the open mouth: they only appear when the mouth is open and well lit, and they say nothing about the tongue behind the teeth. Jaw tension itself isn&apos;t visible; we report movement patterns teachers associate with it.
      </p>
      <div className="flex flex-wrap gap-3">
        {onContinue && (
          <Button onClick={onContinue}>
            <Check size={15} /> {continueLabel}
          </Button>
        )}
        <Button variant="ghost" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </Card>
  );
}

function sampleMouth(v: HTMLVideoElement, lm: Pt[], scratch: React.RefObject<HTMLCanvasElement | null>) {
  const W = 320;
  const H = Math.round((W * v.videoHeight) / v.videoWidth);
  scratch.current ??= document.createElement("canvas");
  const c = scratch.current;
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(v, 0, 0, W, H);
  const img = ctx.getImageData(0, 0, W, H);
  const poly = INNER_LIP_CONTOUR.map((i) => [lm[i].x * W, lm[i].y * H] as [number, number]);
  const a = samplePatch(img.data, W, H, lm[FACE.cheekA].x * W, lm[FACE.cheekA].y * H);
  const b = samplePatch(img.data, W, H, lm[FACE.cheekB].x * W, lm[FACE.cheekB].y * H);
  if (!a || !b) return null;
  return analyseMouthPixels(img.data, W, H, poly, { r: (a.r + b.r) / 2, g: (a.g + b.g) / 2, b: (a.b + b.b) / 2 });
}

function prep(canvas: HTMLCanvasElement | null) {
  if (!canvas) return null;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return canvas.getContext("2d");
}

function drawFace(canvas: HTMLCanvasElement | null, lm: Pt[] | null) {
  const ctx = prep(canvas);
  if (!ctx || !canvas) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!lm) return;
  const W = canvas.width, H = canvas.height;
  ctx.strokeStyle = "rgba(212,163,90,0.9)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  INNER_LIP_CONTOUR.forEach((i, k) => (k ? ctx.lineTo(lm[i].x * W, lm[i].y * H) : ctx.moveTo(lm[i].x * W, lm[i].y * H)));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = "rgba(236,230,220,0.35)";
  ctx.beginPath();
  ctx.moveTo(lm[FACE.eyeOuterA].x * W, lm[FACE.eyeOuterA].y * H);
  ctx.lineTo(lm[FACE.eyeOuterB].x * W, lm[FACE.eyeOuterB].y * H);
  ctx.stroke();
}

function drawPose(canvas: HTMLCanvasElement | null, lm: Pt[]) {
  const ctx = canvas?.getContext("2d");
  if (!ctx || !canvas) return;
  const W = canvas.width, H = canvas.height;
  ctx.strokeStyle = "rgba(143,191,138,0.7)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lm[POSE.shoulderA].x * W, lm[POSE.shoulderA].y * H);
  ctx.lineTo(lm[POSE.shoulderB].x * W, lm[POSE.shoulderB].y * H);
  ctx.stroke();
}
