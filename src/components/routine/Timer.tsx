"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/primitives";

/** Countdown for one routine item. Wall-clock based, so it stays accurate if the tab throttles. */
export function Timer({ seconds, onElapsed }: { seconds: number; onElapsed?: (secondsPractised: number) => void }) {
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(false);
  const endAt = useRef(0);
  const fired = useRef(false);
  const cb = useRef(onElapsed);
  useEffect(() => {
    cb.current = onElapsed;
  });

  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => {
      const l = Math.max(0, (endAt.current - performance.now()) / 1000);
      setLeft(l);
      if (l === 0) {
        setRunning(false);
        if (!fired.current) {
          fired.current = true;
          cb.current?.(seconds);
          if ("vibrate" in navigator) navigator.vibrate?.(200);
        }
      }
    }, 250);
    return () => clearInterval(iv);
  }, [running, seconds]);

  const mm = Math.floor(Math.ceil(left) / 60);
  const ss = String(Math.ceil(left) % 60).padStart(2, "0");
  const pct = 100 - (left / seconds) * 100;

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative h-14 w-14 shrink-0" aria-hidden>
        <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(236,230,220,0.08)" strokeWidth="3" />
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="#d4a35a" strokeWidth="3" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} strokeLinecap="round" />
        </svg>
      </div>
      <span className="font-mono text-3xl text-paper tabular" role="timer" aria-live="off">
        {mm}:{ss}
      </span>
      <div className="flex gap-2">
        {running ? (
          <Button variant="secondary" className="h-9 px-4" onClick={() => setRunning(false)}>
            <Pause size={14} /> Pause
          </Button>
        ) : (
          <Button
            className="h-9 px-4"
            onClick={() => {
              if (left === 0) {
                setLeft(seconds);
                fired.current = false;
                endAt.current = performance.now() + seconds * 1000;
              } else endAt.current = performance.now() + left * 1000;
              setRunning(true);
            }}
          >
            <Play size={14} /> {left === seconds ? "Start timer" : left === 0 ? "Restart" : "Resume"}
          </Button>
        )}
        <Button
          variant="ghost"
          className="h-9 px-3"
          aria-label="Reset timer"
          onClick={() => {
            setRunning(false);
            setLeft(seconds);
            fired.current = false;
          }}
        >
          <RotateCcw size={14} />
        </Button>
      </div>
      {left === 0 && <span className="text-sm text-tune">Time&apos;s up.</span>}
    </div>
  );
}
