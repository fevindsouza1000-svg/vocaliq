"use client";
import { useState } from "react";

export interface Bar {
  label: string;
  value: number;
  detail: string;
}

/** Single-series bar chart (brass, no legend). Hover/focus for details; table view available. */
export function BarChart({ title, unit, bars }: { title: string; unit: string; bars: Bar[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const W = 1000, H = 240, pad = { l: 40, r: 8, t: 18, b: 26 };
  const max = Math.max(1, ...bars.map((b) => b.value));
  const slot = (W - pad.l - pad.r) / bars.length;
  const bw = Math.min(36, slot - 2);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  return (
    <figure className="rounded-2xl border border-ink-700 bg-ink-900/80 p-5">
      <figcaption className="mb-3 flex items-baseline justify-between">
        <span className="font-display text-xl text-paper">
          {title} <span className="ml-1 font-sans text-xs text-paper-mute">{unit}</span>
        </span>
        <button onClick={() => setTable((t) => !t)} className="text-xs text-brass hover:underline">
          {table ? "Show chart" : "Show table"}
        </button>
      </figcaption>
      {table ? (
        <table className="w-full text-left text-sm">
          <tbody className="font-mono text-paper-dim tabular">
            {bars.map((b) => (
              <tr key={b.label} className="border-t border-ink-700/70">
                <td className="py-1.5">{b.label}</td>
                <td className="py-1.5 text-paper">
                  {b.value} {unit}
                </td>
                <td className="py-1.5 font-sans text-xs">{b.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title} per period`}>
            {[0, max / 2, max].map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="rgba(236,230,220,0.07)" />
                <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="rgba(236,230,220,0.62)" fontFamily="ui-monospace, monospace">
                  {Math.round(t)}
                </text>
              </g>
            ))}
            {bars.map((b, i) => {
              const x = pad.l + i * slot + (slot - bw) / 2;
              const h = Math.max(b.value > 0 ? 2 : 0, H - pad.b - y(b.value));
              return (
                <g key={b.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${b.label}: ${b.value} ${unit}`}>
                  <rect x={pad.l + i * slot} y={pad.t} width={slot} height={H - pad.t - pad.b} fill="transparent" />
                  <path d={roundedTop(x, H - pad.b - h, bw, h, 4)} fill={hover === i ? "#e0b26b" : "#d4a35a"} />
                  <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="rgba(236,230,220,0.62)">
                    {b.label}
                  </text>
                </g>
              );
            })}
            {bars.length > 0 && bars[bars.length - 1].value > 0 && (
              <text x={pad.l + (bars.length - 1) * slot + slot / 2} y={y(bars[bars.length - 1].value) - 5} textAnchor="middle" fontSize="11" fill="#ece6dc" fontFamily="ui-monospace, monospace">
                {bars[bars.length - 1].value}
              </text>
            )}
          </svg>
          {hover !== null && (
            <div className="pointer-events-none absolute top-0 z-10 w-44 -translate-x-1/2 rounded-lg border border-ink-600 bg-ink-850 px-3 py-2 text-xs shadow-xl" style={{ left: `${Math.min(85, Math.max(15, ((pad.l + hover * slot + slot / 2) / W) * 100))}%` }}>
              <p className="text-paper-mute">{bars[hover].label}</p>
              <p className="font-mono text-sm text-paper tabular">
                {bars[hover].value} {unit}
              </p>
              <p className="text-paper-dim">{bars[hover].detail}</p>
            </div>
          )}
        </div>
      )}
    </figure>
  );
}

function roundedTop(x: number, y: number, w: number, h: number, r: number): string {
  if (h <= 0) return "";
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}
