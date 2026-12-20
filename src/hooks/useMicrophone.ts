"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MicSession, MicPermissionError } from "@/lib/audio/mic";
import { AnalysisEngine, type EngineSnapshot } from "@/lib/audio/engine";
import { gateForNoiseFloor } from "@/lib/audio/pitch";
import { KEYS, read } from "@/lib/storage/local-store";
import { useMediaActivity } from "@/components/media/MediaActivity";

export type CaptureStatus = "idle" | "starting" | "live" | "error";

/**
 * Explicit, user-initiated microphone capture with live analysis.
 * - start() must be called from a user gesture.
 * - Capture stops on stop(), on unmount, and when the tab is hidden
 *   (no background listening).
 */
export function useMicrophone(owner: string) {
  const { register } = useMediaActivity();
  const [status, setStatus] = useState<CaptureStatus>("idle");
  const [error, setError] = useState<MicPermissionError | null>(null);
  const [engine, setEngine] = useState<AnalysisEngine | null>(null);
  const [session, setSession] = useState<MicSession | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    setEngine(null);
    setSession(null);
    setStatus("idle");
  }, []);

  const start = useCallback(async () => {
    if (cleanupRef.current) return;
    setStatus("starting");
    setError(null);
    try {
      const s = await MicSession.start();
      // Silence gate adapts to the room measured in the assessment/device check.
      const e = new AnalysisEngine(s, 10, { minRms: gateForNoiseFloor(read(KEYS.equipment)?.noiseFloorDbfs) });
      e.start();
      const unregister = register("microphone", owner, () => stop());
      cleanupRef.current = () => {
        e.stop();
        void s.stop();
        unregister();
      };
      setSession(s);
      setEngine(e);
      setStatus("live");
    } catch (err) {
      setError(err instanceof MicPermissionError ? err : new MicPermissionError("Could not start the microphone.", "unknown"));
      setStatus("error");
    }
  }, [owner, register, stop]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") stop();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [stop]);

  return { status, error, engine, session, start, stop };
}

/** Subscribe to engine snapshots, throttled for React rendering. */
export function useEngineSnapshot(engine: AnalysisEngine | null, hz = 20): EngineSnapshot | null {
  const [snap, setSnap] = useState<EngineSnapshot | null>(null);
  useEffect(() => {
    if (!engine) return;
    let last = 0;
    const unsub = engine.subscribe((s) => {
      const now = performance.now();
      if (now - last >= 1000 / hz) {
        last = now;
        setSnap(s);
      }
    });
    return () => {
      unsub();
      setSnap(null);
    };
  }, [engine, hz]);
  return engine ? snap : null;
}
