"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AnalysisEngine, Take } from "@/lib/audio/engine";

interface Options {
  maxSec: number;
  /** Auto-stop after this much silence once at least `minVoicedSec` of voice was heard. */
  silenceStopSec?: number;
  minVoicedSec?: number;
  onDone: (take: Take) => void;
}

/**
 * Free-length recording on a live engine: stops on demand, at `maxSec`, or
 * automatically when the singer stops (sustained silence after voicing).
 */
export function useTakeRecorder(engine: AnalysisEngine | null, opts: Options) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const optsRef = useRef(opts);
  useEffect(() => {
    optsRef.current = opts;
  });
  const cleanup = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    cleanup.current?.();
    cleanup.current = null;
    setRecording(false);
    const tk = engine?.endTake();
    if (tk) optsRef.current.onDone(tk);
  }, [engine]);

  const start = useCallback(() => {
    if (!engine || cleanup.current) return;
    const { maxSec } = optsRef.current;
    engine.beginTake(maxSec + 1);
    const t0 = engine.elapsed;
    let voiced = 0;
    let lastVoiced = -1;
    let stopping = false;
    const unsub = engine.subscribe((s) => {
      const t = s.frame.t - t0;
      if (s.frame.freq !== null) {
        voiced += 512 / engine.sampleRate;
        lastVoiced = t;
      }
      const o = optsRef.current;
      const silence = o.silenceStopSec ?? 1.2;
      if (!stopping && (t >= maxSec || (voiced >= (o.minVoicedSec ?? 1) && lastVoiced >= 0 && t - lastVoiced >= silence))) {
        stopping = true;
        queueMicrotask(stop);
      }
    });
    const iv = setInterval(() => setElapsed(engine.elapsed - t0), 100);
    cleanup.current = () => {
      unsub();
      clearInterval(iv);
    };
    setElapsed(0);
    setRecording(true);
  }, [engine, stop]);

  const cancel = useCallback(() => {
    cleanup.current?.();
    cleanup.current = null;
    engine?.endTake();
    setRecording(false);
  }, [engine]);

  useEffect(() => () => cleanup.current?.(), []);
  // Engine gone (mic stopped) → abandon the take.
  useEffect(() => {
    if (!engine && cleanup.current) {
      cleanup.current();
      cleanup.current = null;
      queueMicrotask(() => setRecording(false));
    }
  }, [engine]);

  return { recording, elapsed, start, stop, cancel };
}
