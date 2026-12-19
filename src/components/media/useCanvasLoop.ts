"use client";
import { useEffect, useRef } from "react";

/**
 * Runs `draw` every animation frame on a DPR-correct 2D canvas sized to its
 * CSS box. `draw` receives CSS-pixel width/height. The latest `draw` closure is
 * always used without restarting the loop.
 */
export function useCanvasLoop(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, active = true) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  useEffect(() => {
    drawRef.current = draw;
  }, [draw]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawRef.current(ctx, w, h);
      if (active) raf = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(raf);
  }, [active]);

  return ref;
}

export const COLORS = {
  grid: "rgba(236,230,220,0.06)",
  gridStrong: "rgba(236,230,220,0.12)",
  label: "rgba(236,230,220,0.38)",
  paper: "#ece6dc",
  brass: "#d4a35a",
  tune: "#8fbf8a",
  warn: "#d9b45f",
  off: "#d9785f",
};

export function centsColor(cents: number): string {
  const a = Math.abs(cents);
  return a <= 15 ? COLORS.tune : a <= 30 ? COLORS.warn : COLORS.off;
}
