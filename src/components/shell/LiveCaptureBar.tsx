"use client";
import { Mic, Video } from "lucide-react";
import { useMediaActivity } from "@/components/media/MediaActivity";

/**
 * Persistent, always-visible indicator whenever the microphone or camera is
 * open anywhere in the app, with a one-tap stop. Required by the privacy spec.
 */
export function LiveCaptureBar() {
  const { active, stopAll } = useMediaActivity();
  if (active.length === 0) return null;
  const mic = active.some((a) => a.kind === "microphone");
  const cam = active.some((a) => a.kind === "camera");
  const label = mic && cam ? "Microphone and camera are on" : mic ? "Microphone is on" : "Camera is on";
  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-rec/30 bg-[#2a1512]/95 px-4 py-2 text-sm backdrop-blur"
    >
      <span className="flex items-center gap-2.5 text-paper">
        <span className="rec-dot h-2 w-2 rounded-full bg-rec" />
        {mic && <Mic size={14} className="text-rec" aria-hidden />}
        {cam && <Video size={14} className="text-rec" aria-hidden />}
        <span>{label}</span>
        <span className="hidden text-paper-mute sm:inline">· analysed on this device, not recorded</span>
      </span>
      <button onClick={stopAll} className="rounded-full border border-rec/40 px-3 py-1 text-xs font-medium text-paper hover:bg-rec/15">
        Stop all
      </button>
    </div>
  );
}
