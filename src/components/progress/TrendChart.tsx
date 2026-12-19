"use client";
import { useState } from "react";

export interface TrendPoint {
  date: Date;
  value: number;
  /** Microphone or room differs from the previous point — compare with care. */
  conditionsChanged: boolean;
  detail: string;
}

interface Props {
  title: string;
  unit: string;
  points: TrendPoint[];
  /** Copy for the reader, e.g. "Lower is better". */
  direction: string;
  format?: (v: number) => string;
}

/**
 * Single-series trend of real saved results. One colour (brass), so no
 * legend: the title says what is plotted. Filled markers = same recording
 * conditions as the previous result; hollow = conditions changed. Hover or
 * focus a point for details; a table view is always available.
 */
export function TrendChart({ title, unit, points, direction, format = (v) => v.toFixed(0) }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const W = 560;
  const H = 200;
  const pad = { l: 40, r: 16, t: 14, b: 28 };
  const vals = points.map((p) => p.value);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const span = hi - lo || Math.max(1, Math.abs(hi) * 0.2);
  lo = Math.max(0, lo - span * 0.25);
  hi = hi + span * 0.25;
  const x = (i: number) => pad.l + (points.length === 1 ? (W - pad.l - pad.r) / 2 : (i / (points.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const ticks = [lo, (lo + hi) / 2, hi];
  // Open the tooltip below points in the upper half so it never covers the title.
  const below = hover !== null && y(points[hover].value) < H * 0.45;
  const fmtDate = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });

  return (
    <figure className="rounded-2xl border border-ink-700 bg-ink-900/80 p-5">
      <figcaption className="mb-3 flex items-baseline justify-between gap-3">
        <span>
          <span className="font-display text-xl text-paper">{title}</span>
          <span className="ml-2 text-xs text-paper-mute">
            {unit} · {direction}
          </span>
        </span>
        <button onClick={() => setTable((t) => !t)} className="text-xs text-brass hover:underline">
          {table ? "Show chart" : "Show table"}
        </button>
      </figcaption>

      {table ? (
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.14em] text-paper-mute">
            <tr>
              <th className="py-1.5 font-normal">Date</th>
              <th className="py-1.5 font-normal">Value</th>
              <th className="py-1.5 font-normal">Conditions</th>
            </tr>
          </thead>
          <tbody className="font-mono text-paper-dim tabular">
            {points.map((p, i) => (
              <tr key={i} className="border-t border-ink-700/70">
                <td className="py-1.5">{fmtDate(p.date)}</td>
                <td className="py-1.5 text-paper">
                  {format(p.value)} {unit}
                </td>
                <td className="py-1.5 font-sans text-xs">{p.conditionsChanged ? "Changed" : "Same as previous"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label={`${title} over time`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="rgba(236,230,220,0.07)" />
                <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill="rgba(236,230,220,0.62)" fontFamily="ui-monospace, monospace">
                  {format(t)}
                </text>
              </g>
            ))}
            <text x={pad.l} y={H - 8} fontSize="10" fill="rgba(236,230,220,0.62)">
              {fmtDate(points[0].date)}
            </text>
            {points.length > 1 && (
              <text x={W - pad.r} y={H - 8} textAnchor="end" fontSize="10" fill="rgba(236,230,220,0.62)">
                {fmtDate(points[points.length - 1].date)}
              </text>
            )}
            {points.length > 1 && (
              <path d={points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="#d4a35a" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            )}
            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="rgba(236,230,220,0.18)" />}
            {points.map((p, i) => (
              <g key={i}>
                <circle cx={x(i)} cy={y(p.value)} r="5" fill={p.conditionsChanged ? "#141311" : "#d4a35a"} stroke="#d4a35a" strokeWidth="2" />
                <circle cx={x(i)} cy={y(p.value)} r="7" fill="none" stroke="#141311" strokeWidth="2" />
                <circle
                  cx={x(i)}
                  cy={y(p.value)}
                  r="16"
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${fmtDate(p.date)}: ${format(p.value)} ${unit}${p.conditionsChanged ? ", recording conditions changed" : ""}`}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                />
              </g>
            ))}
            {/* Direct label on the latest value only. */}
            <text x={x(points.length - 1)} y={y(points[points.length - 1].value) - 12} textAnchor="middle" fontSize="11" fill="#ece6dc" fontFamily="ui-monospace, monospace">
              {format(points[points.length - 1].value)}
            </text>
          </svg>
          {hover !== null && (
            <div
              className={`pointer-events-none absolute z-10 w-56 -translate-x-1/2 rounded-lg border border-ink-600 bg-ink-850 px-3 py-2 text-xs shadow-xl ${below ? "" : "-translate-y-full"}`}
              style={{ left: `${Math.min(80, Math.max(20, (x(hover) / W) * 100))}%`, top: `${(y(points[hover].value) / H) * 100 + (below ? 6 : -4)}%` }}
            >
              <p className="text-paper-mute">{points[hover].date.toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
              <p className="mt-0.5 font-mono text-sm text-paper tabular">
                {format(points[hover].value)} {unit}
              </p>
              <p className="mt-1 text-paper-dim">{points[hover].detail}</p>
              {points[hover].conditionsChanged && <p className="mt-1 text-warn">Different mic or room noise from the previous result.</p>}
            </div>
          )}
          <p className="mt-2 flex items-center gap-4 text-[11px] text-paper-mute">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-brass" /> Same setup as previous
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-brass" /> Setup changed — compare with care
            </span>
          </p>
        </div>
      )}
    </figure>
  );
}
