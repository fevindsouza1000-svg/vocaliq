"use client";
/**
 * Global registry of live capture devices. Any component that opens the
 * microphone or camera registers here so the app shell can show a persistent
 * "live" indicator with a one-tap stop — no hidden or background capture.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type CaptureKind = "microphone" | "camera";

interface Entry {
  id: number;
  kind: CaptureKind;
  owner: string;
  stop: () => void;
}

interface Ctx {
  active: Entry[];
  register: (kind: CaptureKind, owner: string, stop: () => void) => () => void;
  stopAll: () => void;
}

const MediaActivityContext = createContext<Ctx | null>(null);

export function MediaActivityProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<Entry[]>([]);
  const nextId = useRef(1);
  const activeRef = useRef<Entry[]>([]);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const register = useCallback((kind: CaptureKind, owner: string, stop: () => void) => {
    const id = nextId.current++;
    setActive((a) => [...a, { id, kind, owner, stop }]);
    return () => setActive((a) => a.filter((e) => e.id !== id));
  }, []);

  const stopAll = useCallback(() => {
    // Each owner's stop() unregisters itself.
    activeRef.current.forEach((e) => e.stop());
  }, []);

  const value = useMemo(() => ({ active, register, stopAll }), [active, register, stopAll]);
  return <MediaActivityContext.Provider value={value}>{children}</MediaActivityContext.Provider>;
}

export function useMediaActivity(): Ctx {
  const c = useContext(MediaActivityContext);
  if (!c) throw new Error("useMediaActivity must be used inside MediaActivityProvider");
  return c;
}
