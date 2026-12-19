"use client";
import { useCallback } from "react";
import type { AnalysisEngine } from "@/lib/audio/engine";
import { freqToMidi, midiToName, isBlackKey, swaraFor, midiToFreq, DEFAULT_A4 } from "@/lib/audio/notes";
import { toDbfs } from "@/lib/audio/level";
import { useCanvasLoop, COLORS, centsColor } from "./useCanvasLoop";
import { cx } from "@/components/ui/primitives";

/* ------------------------------ Waveform ------------------------------ */

export function Waveform({ engine, className }: { engine: AnalysisEngine | null; className?: string }) {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const mid = h / 2;
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(w, mid);
      ctx.stroke();
      const buf = engine?.latest?.waveform;
      if (!buf) return;
      ctx.strokeStyle = COLORS.brass;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const step = buf.length / w;
      for (let x = 0; x < w; x++) {
        const v = buf[Math.floor(x * step)] ?? 0;
        const y = mid - v * mid * 0.95;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    },
    [engine],
  );
  const ref = useCanvasLoop(draw, !!engine);
  return <canvas ref={ref} className={cx("block h-20 w-full", className)} aria-label="Live waveform" role="img" />;
}

/* ----------------------------- Level meter ---------------------------- */

/** Horizontal input meter in dBFS, -60…0, with clip zone. */
export function LevelMeter({ engine, className }: { engine: AnalysisEngine | null; className?: string }) {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const segs = 40;
      const gap = 2;
      const sw = (w - gap * (segs - 1)) / segs;
      const rmsLin = engine?.latest?.frame.rms ?? 0;
      const db = toDbfs(rmsLin);
      const lit = Math.max(0, Math.min(segs, Math.round(((db + 60) / 60) * segs)));
      for (let i = 0; i < segs; i++) {
        const segDb = -60 + (i / segs) * 60;
        const on = i < lit;
        ctx.fillStyle = on ? (segDb > -6 ? COLORS.off : segDb > -18 ? COLORS.warn : COLORS.tune) : "rgba(236,230,220,0.07)";
        ctx.fillRect(i * (sw + gap), 0, sw, h);
      }
    },
    [engine],
  );
  const ref = useCanvasLoop(draw, !!engine);
  return <canvas ref={ref} className={cx("block h-2.5 w-full", className)} aria-label="Input level meter" role="img" />;
}

/* ----------------------------- Pitch curve ---------------------------- */

interface PitchCurveProps {
  engine: AnalysisEngine | null;
  a4?: number;
  saMidi?: number | null;
  notation?: "western" | "sargam";
  windowSec?: number;
  /** Optional target note to draw as a reference line. */
  targetMidi?: number | null;
  className?: string;
}

/**
 * Scrolling F0 curve on a semitone grid. Only measured, voiced frames are
 * drawn — gaps mean no reliable pitch was detected.
 */
export function PitchCurve({ engine, a4 = DEFAULT_A4, saMidi, notation = "western", windowSec = 8, targetMidi, className }: PitchCurveProps) {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const hist = engine?.history ?? [];
      const now = engine ? engine.elapsed : 0;
      const voiced = hist.filter((f) => f.freq !== null && f.t > now - windowSec);
      // Vertical window: centre on recent median, span 14 semitones.
      let centre = targetMidi ?? (saMidi != null && notation === "sargam" ? saMidi + 5 : 60);
      if (voiced.length > 3) {
        const ms = voiced.slice(-30).map((f) => freqToMidi(f.freq!, a4)).sort((a, b) => a - b);
        centre = ms[ms.length >> 1];
      }
      const span = 14;
      const lo = Math.floor(centre - span / 2);
      const hi = lo + span;
      const labelW = 44;
      const plotW = w - labelW;
      const y = (m: number) => h - ((m - lo) / (hi - lo)) * h;

      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textBaseline = "middle";
      for (let m = lo; m <= hi; m++) {
        const isTonic = saMidi != null && notation === "sargam" && (((m - saMidi) % 12) + 12) % 12 === 0;
        const strong = notation === "sargam" ? isTonic : m % 12 === 0;
        ctx.strokeStyle = strong ? COLORS.gridStrong : COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(labelW, y(m));
        ctx.lineTo(w, y(m));
        ctx.stroke();
        let label: string | null = null;
        if (notation === "sargam" && saMidi != null) {
          const s = swaraFor(midiToFreq(m, a4), midiToFreq(saMidi, a4));
          label = s.short + (s.saptak === "mandra" ? "̣" : s.saptak === "taar" ? "̇" : "");
        } else if (!isBlackKey(m)) label = midiToName(m);
        if (label) {
          ctx.fillStyle = strong ? COLORS.paper : COLORS.label;
          ctx.fillText(label, 6, y(m));
        }
      }

      if (targetMidi != null) {
        ctx.strokeStyle = COLORS.brass;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(labelW, y(targetMidi));
        ctx.lineTo(w, y(targetMidi));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Curve: segments break across gaps > 80 ms.
      let prev: { x: number; y: number; t: number } | null = null;
      ctx.lineWidth = 2.25;
      ctx.lineCap = "round";
      for (const f of voiced) {
        const m = freqToMidi(f.freq!, a4);
        const px = labelW + ((f.t - (now - windowSec)) / windowSec) * plotW;
        const py = y(m);
        const cents = (m - Math.round(m)) * 100;
        if (prev && f.t - prev.t < 0.08) {
          ctx.strokeStyle = centsColor(targetMidi != null ? (m - targetMidi) * 100 : cents);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(px, py);
          ctx.stroke();
        }
        prev = { x: px, y: py, t: f.t };
      }
      if (prev) {
        ctx.fillStyle = COLORS.paper;
        ctx.beginPath();
        ctx.arc(prev.x, prev.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    [engine, a4, saMidi, notation, windowSec, targetMidi],
  );
  const ref = useCanvasLoop(draw, !!engine);
  return <canvas ref={ref} className={cx("block h-64 w-full sm:h-80", className)} role="img" aria-label="Live pitch curve" />;
}

/* ------------------------------ Piano strip --------------------------- */

/** Two-octave-plus keyboard that highlights the currently sung note. Clickable to play a reference. */
export function PianoStrip({
  from = 48,
  to = 72,
  activeMidi,
  onKey,
  highlight,
  className,
}: {
  from?: number;
  to?: number;
  activeMidi?: number | null;
  onKey?: (midi: number) => void;
  /** Inclusive [low, high] MIDI span to tint (e.g. an observed range). */
  highlight?: [number, number] | null;
  className?: string;
}) {
  const inSpan = (m: number) => !!highlight && m >= highlight[0] && m <= highlight[1];
  const whites: number[] = [];
  for (let m = from; m <= to; m++) if (!isBlackKey(m)) whites.push(m);
  const ww = 100 / whites.length;
  return (
    <div className={cx("relative h-24 w-full select-none", className)} role="group" aria-label="Reference keyboard">
      {whites.map((m, i) => (
        <button
          key={m}
          type="button"
          onClick={() => onKey?.(m)}
          aria-label={`Play ${midiToName(m)}`}
          style={{ left: `${i * ww}%`, width: `${ww}%` }}
          className={cx(
            "absolute top-0 h-full rounded-b-md border border-ink-950 transition-colors duration-100",
            activeMidi === m ? "bg-brass" : inSpan(m) ? "bg-[#e3c48f] hover:bg-[#ecd3a6]" : "bg-[#d9d2c6] hover:bg-[#ece6dc]",
          )}
        >
          {m % 12 === 0 && <span className="absolute bottom-1.5 left-0 right-0 text-center font-mono text-[9px] text-ink-700">{midiToName(m)}</span>}
        </button>
      ))}
      {whites.map((m, i) =>
        m + 1 <= to && isBlackKey(m + 1) ? (
          <button
            key={m + 1}
            type="button"
            onClick={() => onKey?.(m + 1)}
            aria-label={`Play ${midiToName(m + 1)}`}
            style={{ left: `${(i + 1) * ww - ww * 0.3}%`, width: `${ww * 0.6}%` }}
            className={cx("absolute top-0 z-10 h-[60%] rounded-b-md border border-ink-950", activeMidi === m + 1 ? "bg-brass" : inSpan(m + 1) ? "bg-brass-soft hover:bg-brass" : "bg-ink-800 hover:bg-ink-600")}
          />
        ) : null,
      )}
    </div>
  );
}
