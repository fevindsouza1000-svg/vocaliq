"use client";
import { useEffect, useRef } from "react";
import { Camera, Check, Square } from "lucide-react";
import { useCamera } from "@/hooks/useCamera";
import { saveEquipmentCheck, useEquipmentCheck } from "@/hooks/useStore";
import { Button, Pill } from "@/components/ui/primitives";
import { PermissionError } from "./PermissionError";

/**
 * Camera check with a framing guide. Phase 1: preview only — there is no
 * automated face/pose analysis yet, so the user confirms framing themselves.
 */
export function CameraCheck() {
  const cam = useCamera("Camera check");
  const saved = useEquipmentCheck();
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.srcObject = cam.session?.stream ?? null;
    if (cam.session) void v.play().catch(() => {});
  }, [cam.session]);

  const s = cam.session?.settings;
  const resolution = s?.width && s?.height ? `${s.width}×${s.height}` : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-ink-700 bg-ink-950 sm:aspect-video">
        <video ref={video} muted playsInline className="h-full w-full -scale-x-100 object-cover" aria-label="Camera preview (mirrored)" />
        {cam.status === "live" ? (
          <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            <ellipse cx="80" cy="38" rx="17" ry="23" fill="none" stroke="rgba(212,163,90,0.75)" strokeWidth="0.5" strokeDasharray="2 1.5" />
            <path d="M44 90 C 48 70, 64 64, 80 64 C 96 64, 112 70, 116 90" fill="none" stroke="rgba(212,163,90,0.45)" strokeWidth="0.5" strokeDasharray="2 1.5" />
            <line x1="60" y1="70" x2="100" y2="70" stroke="rgba(236,230,220,0.18)" strokeWidth="0.3" />
          </svg>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <Camera size={28} strokeWidth={1.4} className="text-paper-faint" />
            <p className="max-w-sm text-sm text-paper-mute">Camera is off. It only turns on when you press Start, and turns off when you leave this page.</p>
          </div>
        )}
        {cam.status === "live" && (
          <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-ink-950/80 px-2.5 py-1 text-[11px] text-paper">
            <span className="rec-dot h-1.5 w-1.5 rounded-full bg-rec" /> Camera on · local only
          </span>
        )}
      </div>

      {cam.status === "live" && (
        <ul className="grid gap-2 text-sm text-paper-dim sm:grid-cols-3">
          <li>· Face inside the oval, eyes level with the lens.</li>
          <li>· Shoulders visible along the lower guide.</li>
          <li>· Light in front of you, not behind.</li>
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {cam.status !== "live" ? (
          <Button onClick={cam.start} disabled={cam.status === "starting"}>
            <Camera size={16} /> {cam.status === "starting" ? "Waiting for permission…" : "Start camera"}
          </Button>
        ) : (
          <>
            <Button
              onClick={() => {
                saveEquipmentCheck({ cameraOk: true, cameraResolution: resolution });
                cam.stop();
              }}
            >
              <Check size={16} /> Framing looks good
            </Button>
            <Button variant="secondary" onClick={cam.stop}>
              <Square size={13} /> Stop camera
            </Button>
            {resolution && <span className="font-mono text-xs text-paper-mute tabular">{resolution}</span>}
          </>
        )}
      </div>
      {cam.error && <PermissionError kind="camera" error={cam.error} />}
      {saved?.cameraOk && cam.status !== "live" && (
        <div className="flex items-center gap-2 text-sm text-paper-dim">
          <Pill tone="tune">Camera confirmed</Pill>
          {saved.cameraResolution && <span className="font-mono text-xs tabular">{saved.cameraResolution}</span>}
        </div>
      )}
    </div>
  );
}
