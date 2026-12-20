"use client";
/**
 * Device check: runs each link in the microphone and camera chain and shows
 * exactly where it breaks, with a copyable report for support.
 */
import { useRef, useState } from "react";
import { Camera, Check, Copy, Mic, X, Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { DEVICE_REPORT_KEY } from "@/lib/cloud/feedback";
import { MicSession } from "@/lib/audio/mic";
import { PitchTracker } from "@/lib/audio/pitch";
import { toDbfs } from "@/lib/audio/level";
import { nearestNote } from "@/lib/audio/notes";
import { loadVision } from "@/lib/camera/landmarks";
import { Button, Card, CardTitle, cx } from "@/components/ui/primitives";
import { sleep } from "@/lib/exercises/build";

type Status = "pending" | "running" | "pass" | "warn" | "fail";
interface Row {
  id: string;
  label: string;
  status: Status;
  detail: string;
}

const errText = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));

export function DeviceCheck() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState<"mic" | "cam" | null>(null);
  const [copied, setCopied] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  const set = (id: string, label: string, status: Status, detail = "") =>
    setRows((rs) => {
      const i = rs.findIndex((r) => r.id === id);
      const row = { id, label, status, detail };
      return i < 0 ? [...rs, row] : rs.map((r, k) => (k === i ? row : r));
    });

  function environment() {
    set("secure", "Secure connection (https)", window.isSecureContext ? "pass" : "fail", window.isSecureContext ? "" : "Microphone and camera need https.");
    const hasMedia = typeof navigator.mediaDevices?.getUserMedia === "function";
    set("media", "Browser supports microphone/camera", hasMedia ? "pass" : "fail", hasMedia ? "" : "Not available — in-app browsers (Instagram, WhatsApp, etc.) often block this. Open the link in Chrome or Safari.");
    const AC = typeof AudioContext !== "undefined";
    set("audio", "Audio engine (AudioWorklet)", AC && "audioWorklet" in AudioContext.prototype ? "pass" : "fail", AC ? "" : "Web Audio not available.");
    set("wasm", "WebAssembly (for face tracking)", typeof WebAssembly === "object" ? "pass" : "fail");
  }

  async function micTest() {
    setBusy("mic");
    environment();
    let s: MicSession | null = null;
    try {
      set("mic-perm", "Microphone permission", "running", "Allow the microphone when asked…");
      s = await MicSession.start();
      set("mic-perm", "Microphone permission", "pass", s.deviceLabel || "granted");
      const tr = s.stream.getAudioTracks()[0]?.getSettings() ?? {};
      set("mic-engine", "Audio engine running", s.suspended ? "warn" : "pass", `state: ${s.context.state}, ${s.sampleRate} Hz${tr.autoGainControl ? ", auto-gain ON (browser ignored request)" : ""}${s.suspended ? " — tap anywhere on the page to enable audio" : ""}`);
      set("mic-data", "Sound arriving", "running", "Sing or say “ahh” for 4 seconds…");
      let chunks = 0;
      let peak = 0;
      let voiced = 0;
      let lastF: number | null = null;
      const tracker = new PitchTracker(2048);
      const win = new Float32Array(2048);
      const unsub = s.onChunk((c) => {
        chunks++;
        win.copyWithin(0, c.length);
        win.set(c, 2048 - c.length);
        for (let i = 0; i < c.length; i++) peak = Math.max(peak, Math.abs(c[i]));
        if (chunks > 4) {
          const f = tracker.analyse(win, s!.sampleRate, 0);
          if (f.freq) {
            voiced++;
            lastF = f.freq;
          }
        }
      });
      await sleep(4000);
      unsub();
      if (chunks === 0) set("mic-data", "Sound arriving", "fail", "No audio data reached the app. The browser may be pausing audio — tap the page and run the test again, or try Chrome.");
      else set("mic-data", "Sound arriving", peak < 0.002 ? "fail" : peak < 0.02 ? "warn" : "pass", `${chunks} blocks, loudest ${toDbfs(peak).toFixed(0)} dBFS${peak < 0.002 ? " — silence. Check the right microphone is selected and not muted." : peak < 0.02 ? " — very quiet; move closer or raise input volume." : ""}`);
      set("mic-pitch", "Singing pitch detected", voiced > 20 ? "pass" : voiced > 0 ? "warn" : "fail", voiced ? `${voiced} pitched frames${lastF ? `, last note ${nearestNote(lastF).name}` : ""}` : "No clear sung note. Sing a steady “ahh”.");
    } catch (e) {
      set("mic-perm", "Microphone", "fail", errText(e));
    } finally {
      await s?.stop();
      setBusy(null);
    }
  }

  async function camTest() {
    setBusy("cam");
    environment();
    let stream: MediaStream | null = null;
    try {
      set("cam-perm", "Camera permission", "running", "Allow the camera when asked…");
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      set("cam-perm", "Camera permission", "pass", stream.getVideoTracks()[0]?.label || "granted");
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      for (let i = 0; i < 30 && !v.videoWidth; i++) await sleep(100);
      set("cam-video", "Camera picture", v.videoWidth ? "pass" : "fail", v.videoWidth ? `${v.videoWidth}×${v.videoHeight}` : "No picture from the camera.");
      set("cam-model", "Face-tracking model", "running", "Loading (first time can take ~10 s)…");
      const t0 = performance.now();
      const vision = await loadVision();
      set("cam-model", "Face-tracking model", "pass", `loaded in ${((performance.now() - t0) / 1000).toFixed(1)} s (${vision.delegate})`);
      set("cam-face", "Face detected", "running", "Look at the camera…");
      let frames = 0, faces = 0, errors = 0;
      let lastErr = "";
      const end = performance.now() + 3000;
      while (performance.now() < end) {
        await new Promise((r) => requestAnimationFrame(r));
        try {
          const r = vision.face.detectForVideo(v, performance.now());
          frames++;
          if (r.faceLandmarks?.length) faces++;
        } catch (e) {
          errors++;
          lastErr = errText(e);
        }
      }
      set("cam-face", "Face detected", faces > frames * 0.5 ? "pass" : faces > 0 ? "warn" : "fail", `${faces} of ${frames} frames${errors ? `, ${errors} errors (${lastErr})` : ""}${faces === 0 && !errors ? " — face the camera with light in front of you." : ""}`);
    } catch (e) {
      set("cam-perm", "Camera", "fail", errText(e));
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
      if (video.current) video.current.srcObject = null;
      setBusy(null);
    }
  }

  const report = () =>
    [`VocalIQ device check — ${new Date().toISOString()}`, `Browser: ${navigator.userAgent}`, ...rows.map((r) => `[${r.status.toUpperCase()}] ${r.label}${r.detail ? ` — ${r.detail}` : ""}`)].join("\n");

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardTitle>Run the checks</CardTitle>
        <p className="mb-5 text-sm text-paper-dim">Each test turns the device on for a few seconds, then off. Nothing is recorded or sent anywhere.</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={micTest} disabled={busy !== null}>
            {busy === "mic" ? <Loader2 size={16} className="animate-spin" /> : <Mic size={16} />} Test microphone
          </Button>
          <Button variant="secondary" onClick={camTest} disabled={busy !== null}>
            {busy === "cam" ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />} Test camera
          </Button>
        </div>
        <video ref={video} muted playsInline className={cx("mt-4 w-48 -scale-x-100 rounded-lg", busy === "cam" ? "block" : "hidden")} />
      </Card>

      {rows.length > 0 && (
        <Card>
          <CardTitle
            aside={
              <div className="flex flex-wrap gap-1">
                <Button
                  variant="ghost"
                  className="h-9 px-3 text-xs"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(report()).catch(() => {});
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  <Copy size={13} /> {copied ? "Copied" : "Copy report"}
                </Button>
                <Button
                  variant="ghost"
                  className="h-9 px-3 text-xs"
                  onClick={() => {
                    sessionStorage.setItem(DEVICE_REPORT_KEY, report());
                    router.push("/feedback");
                  }}
                >
                  <Send size={13} /> Send with feedback
                </Button>
              </div>
            }
          >
            Results
          </CardTitle>
          <ul className="divide-y divide-ink-700/70" aria-live="polite">
            {rows.map((r) => (
              <li key={r.id} className="flex gap-3 py-3">
                <span className={cx("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full", { pass: "bg-tune/15 text-tune", warn: "bg-warn/15 text-warn", fail: "bg-off/15 text-off", running: "text-brass", pending: "text-paper-mute" }[r.status])}>
                  {r.status === "pass" ? <Check size={12} /> : r.status === "fail" ? <X size={12} /> : r.status === "running" ? <Loader2 size={12} className="animate-spin" /> : "!"}
                </span>
                <span className="min-w-0 text-sm">
                  <span className="block text-paper">{r.label}</span>
                  {r.detail && <span className="block break-words text-paper-mute">{r.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
