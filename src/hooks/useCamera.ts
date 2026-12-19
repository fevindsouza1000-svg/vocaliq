"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CameraSession, CameraPermissionError } from "@/lib/camera/camera";
import { useMediaActivity } from "@/components/media/MediaActivity";
import type { CaptureStatus } from "./useMicrophone";

/** Explicit, user-initiated camera capture. Stops on unmount and when the tab is hidden. */
export function useCamera(owner: string) {
  const { register } = useMediaActivity();
  const [status, setStatus] = useState<CaptureStatus>("idle");
  const [error, setError] = useState<CameraPermissionError | null>(null);
  const [session, setSession] = useState<CameraSession | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    setSession(null);
    setStatus("idle");
  }, []);

  const start = useCallback(async () => {
    if (cleanupRef.current) return;
    setStatus("starting");
    setError(null);
    try {
      const s = await CameraSession.start();
      const unregister = register("camera", owner, () => stop());
      cleanupRef.current = () => {
        s.stop();
        unregister();
      };
      setSession(s);
      setStatus("live");
    } catch (err) {
      setError(err instanceof CameraPermissionError ? err : new CameraPermissionError("Could not start the camera.", "unknown"));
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

  return { status, error, session, start, stop };
}
