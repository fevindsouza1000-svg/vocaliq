"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, Mic, Pause, Play, Save, Trash2, TriangleAlert } from "lucide-react";
import type { Confidence } from "@/lib/analysis/confidence";
import type { PitchFrame } from "@/lib/audio/pitch";
import type { Observation } from "@/lib/exercises/interpret";
import type { ExerciseInfo } from "@/lib/exercises/catalog";
import { SAFETY_NOTE } from "@/lib/exercises/catalog";
import { SOURCES } from "@/lib/evidence/sources";
import { freqToMidi, midiToName, isBlackKey } from "@/lib/audio/notes";
import { playSamples } from "@/lib/audio/tone";
import { Button, Card, Eyebrow, Notice, Pill, cx } from "@/components/ui/primitives";
import { PermissionError } from "@/components/media/PermissionError";
import { useEquipmentCheck } from "@/hooks/useStore";
import type { useMicrophone } from "@/hooks/useMicrophone";

/* --------------------------------- Layout -------------------------------- */

export function ExerciseLayout({ info, children }: { info: ExerciseInfo; children: ReactNode }) {
  return (
    <div>
      <Link href="/studio" className="mb-6 inline-flex items-center gap-1.5 text-sm text-paper-mute hover:text-paper">
        <ArrowLeft size={14} /> Practice Studio
      </Link>
      <header className="mb-8">
        <Eyebrow className="mb-3">Exercise · about {info.minutes} min</Eyebrow>
        <h1 className="font-display text-4xl leading-[1.05] sm:text-5xl">{info.title}</h1>
        <p className="mt-3 max-w-2xl text-[15px] text-paper-dim">{info.tagline}</p>
      </header>
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-5">{children}</div>
        <ExerciseInfoPanel info={info} />
      </div>
    </div>
  );
}

function ExerciseInfoPanel({ info }: { info: ExerciseInfo }) {
  return (
    <Card className="h-fit">
      <details open className="group">
        <summary className="mb-4 flex cursor-pointer list-none items-center justify-between font-display text-2xl">
          How to do it
          <span className="text-xs font-sans text-paper-mute group-open:hidden">Show</span>
        </summary>
        <div className="space-y-5 text-sm leading-relaxed text-paper-dim">
          <p>{info.what}</p>
          <Section title="Why it matters">
            <p>{info.why}</p>
          </Section>
          <Section title="How">
            <ol className="list-decimal space-y-1 pl-4">
              {info.how.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ol>
          </Section>
          <Section title="Repetitions">
            <p>{info.reps}</p>
          </Section>
          <Section title="Listen for">
            <ul className="space-y-1">{info.listenFor.map((h) => <li key={h}>· {h}</li>)}</ul>
          </Section>
          <Section title="Avoid">
            <ul className="space-y-1">{info.avoid.map((h) => <li key={h}>· {h}</li>)}</ul>
          </Section>
          <p className="rounded-xl border border-ink-600 p-3 text-xs text-paper-mute">{SAFETY_NOTE}</p>
        </div>
      </details>
    </Card>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] uppercase tracking-[0.16em] text-paper-mute">{title}</p>
      {children}
    </div>
  );
}

/* --------------------------------- Mic gate ------------------------------- */

export type Mic = ReturnType<typeof useMicrophone>;

/** Shows a start-microphone step until the mic is live, plus a noise-check reminder. */
export function MicGate({ mic, children }: { mic: Mic; children: ReactNode }) {
  const equipment = useEquipmentCheck();
  if (mic.status !== "live") {
    return (
      <Card>
        <h2 className="mb-2 font-display text-2xl">Ready when you are</h2>
        <p className="mb-5 max-w-xl text-sm text-paper-dim">
          Turn on your microphone to begin. Audio is analysed on this device; the take is kept in memory only so you can play it back, and is discarded when you leave.
        </p>
        {equipment !== undefined && equipment?.noiseFloorDbfs == null && (
          <div className="mb-5">
            <Notice tone="warn">
              <TriangleAlert size={14} className="mr-1.5 inline -translate-y-px" aria-hidden />
              Room noise hasn&apos;t been measured, so results will be marked lower confidence.{" "}
              <Link href="/assessment#equipment" className="underline">
                Run the equipment check
              </Link>
            </Notice>
          </div>
        )}
        <Button onClick={mic.start} disabled={mic.status === "starting"}>
          <Mic size={16} /> {mic.status === "starting" ? "Waiting for permission…" : "Start microphone"}
        </Button>
        {mic.error && (
          <div className="mt-4">
            <PermissionError kind="microphone" error={mic.error} />
          </div>
        )}
      </Card>
    );
  }
  return <>{children}</>;
}

/* ------------------------------ Result pieces ----------------------------- */

const confStyle = {
  high: { tone: "tune", label: "High confidence" },
  medium: { tone: "warn", label: "Medium confidence" },
  low: { tone: "off", label: "Low confidence" },
  insufficient: { tone: "neutral", label: "Not enough data" },
} as const;

export function ConfidenceBadge({ c, withReasons = false }: { c: Confidence; withReasons?: boolean }) {
  const s = confStyle[c.level];
  return (
    <div>
      <Pill tone={s.tone}>{s.label}</Pill>
      {withReasons && (
        <ul className="mt-2 space-y-0.5 text-xs text-paper-mute">
          {c.reasons.map((r) => (
            <li key={r}>· {r}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MetricTile({ label, value, unit, sub }: { label: string; value: string; unit?: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-ink-700 bg-ink-950/50 p-4">
      <p className="text-[11px] uppercase tracking-[0.16em] text-paper-mute">{label}</p>
      <p className="mt-2 font-display text-4xl leading-none text-paper tabular">
        {value}
        {unit && <span className="ml-1 font-sans text-sm text-paper-mute">{unit}</span>}
      </p>
      {sub && <p className="mt-2 text-xs text-paper-mute">{sub}</p>}
    </div>
  );
}

const obsDot = { good: "bg-tune", ok: "bg-paper-mute", focus: "bg-warn" };

export function ObservationList({ items }: { items: Observation[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((o) => (
        <li key={o.text} className="flex gap-3 text-sm leading-relaxed text-paper-dim">
          <span className={cx("mt-2 h-1.5 w-1.5 shrink-0 rounded-full", obsDot[o.tone])} aria-hidden />
          <span>
            <span className="sr-only">{o.tone === "good" ? "Strength: " : o.tone === "focus" ? "Focus area: " : "Note: "}</span>
            {o.text}
            {o.sources && o.sources.length > 0 && <Cite ids={o.sources} />}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Inline citation links to the Science page. */
export function Cite({ ids }: { ids: string[] }) {
  return (
    <span className="ml-1 whitespace-nowrap align-super text-[10px]">
      {ids.map((id, i) => {
        const src = SOURCES[id];
        if (!src) return null;
        const label = src.cite.split(/[(.]/)[0].trim().split(",")[0].split(" ")[0];
        return (
          <Link key={id} href={`/science#${id}`} title={src.cite} className="mr-1 text-brass hover:underline">
            [{label}{i < ids.length - 1 ? "" : ""}]
          </Link>
        );
      })}
    </span>
  );
}

/** Static contour of a recorded take on a semitone grid, with an optional target line. */
export function TakeContour({ frames, targetMidi, a4 = 440, className }: { frames: PitchFrame[]; targetMidi?: number | null; a4?: number; className?: string }) {
  const voiced = frames.filter((f) => f.freq !== null);
  if (voiced.length < 2) return null;
  const t0 = frames[0].t;
  const t1 = frames[frames.length - 1].t;
  const ms = voiced.map((f) => freqToMidi(f.freq!, a4));
  let lo = Math.floor(Math.min(...ms, targetMidi ?? Infinity)) - 1;
  let hi = Math.ceil(Math.max(...ms, targetMidi ?? -Infinity)) + 1;
  if (hi - lo < 6) {
    const c = (hi + lo) / 2;
    lo = Math.floor(c - 3);
    hi = Math.ceil(c + 3);
  }
  const W = 600;
  const H = 180;
  const L = 36;
  const x = (t: number) => L + ((t - t0) / Math.max(0.001, t1 - t0)) * (W - L - 4);
  const y = (m: number) => 6 + (1 - (m - lo) / (hi - lo)) * (H - 12);
  let d = "";
  let prevT = -1;
  voiced.forEach((f, i) => {
    d += `${prevT >= 0 && f.t - prevT < 0.08 ? "L" : "M"}${x(f.t).toFixed(1)},${y(ms[i]).toFixed(1)} `;
    prevT = f.t;
  });
  const labelEvery = hi - lo > 14 ? 3 : 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cx("h-auto w-full", className)} role="img" aria-label="Pitch contour of your take">
      {Array.from({ length: hi - lo + 1 }, (_, k) => lo + k).map((m) => (
        <g key={m}>
          <line x1={L} x2={W} y1={y(m)} y2={y(m)} stroke="rgba(236,230,220,0.06)" />
          {!isBlackKey(m) && (m - lo) % labelEvery === 0 && (
            <text x={2} y={y(m) + 3} fontSize="9" fill="rgba(236,230,220,0.62)" fontFamily="ui-monospace, monospace">
              {midiToName(m)}
            </text>
          )}
        </g>
      ))}
      {targetMidi != null && <line x1={L} x2={W} y1={y(targetMidi)} y2={y(targetMidi)} stroke="#d4a35a" strokeDasharray="4 4" />}
      <path d={d} fill="none" stroke="#ece6dc" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** Play back the in-memory take. */
export function TakePlayer({ samples, sampleRate }: { samples: Float32Array | null; sampleRate: number }) {
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);
  if (!samples || samples.length === 0) return null;
  return (
    <Button
      variant="secondary"
      onClick={() => {
        if (playing) {
          stopRef.current?.();
          setPlaying(false);
          return;
        }
        stopRef.current = playSamples(samples, sampleRate, () => setPlaying(false));
        setPlaying(true);
      }}
    >
      {playing ? <Pause size={15} /> : <Play size={15} />} {playing ? "Stop playback" : "Play my take"}
    </Button>
  );
}

export function SaveBar({ onSave, onRetry, saved, mode = "save" }: { onSave: () => void; onRetry: () => void; saved: boolean; mode?: "save" | "continue" }) {
  if (mode === "continue") {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onSave}>
          <Check size={15} /> Use this take &amp; continue
        </Button>
        <Button variant="ghost" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {saved ? (
        <Pill tone="tune">
          <Check size={12} /> Saved to your history
        </Pill>
      ) : (
        <Button onClick={onSave}>
          <Save size={15} /> Save result
        </Button>
      )}
      <Button variant="ghost" onClick={onRetry}>
        Try again
      </Button>
      <span className="text-xs text-paper-faint">Only the measurements are saved — never the audio.</span>
    </div>
  );
}

export function DeleteResultButton({ onDelete }: { onDelete: () => void }) {
  return (
    <button onClick={onDelete} aria-label="Delete result" className="rounded p-1 text-paper-faint hover:text-off">
      <Trash2 size={14} />
    </button>
  );
}

/** Scrolls itself into view when it appears, so a new result is never off-screen. */
export function ScrollHere() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  return <div ref={ref} className="-mt-24 h-0 pt-24" aria-hidden />;
}

/**
 * Live feedback while recording, so the singer always knows whether the
 * microphone is actually hearing them. Purely descriptive; no scoring.
 */
export function LiveHint({ mic }: { mic: Mic }) {
  const [state, setState] = useState<{ kind: "quiet" | "unclear" | "ok" | "suspended" | "idle"; note?: string }>({ kind: "idle" });
  useEffect(() => {
    const engine = mic.engine;
    if (!engine) return;
    let quietSince = performance.now();
    let unvoicedSince = performance.now();
    let last = 0;
    const unsub = engine.subscribe((s) => {
      const now = performance.now();
      if (s.frame.rms >= engine.gate) quietSince = now;
      if (s.frame.freq !== null) unvoicedSince = now;
      if (now - last < 250) return;
      last = now;
      if (now - quietSince > 1500) setState({ kind: "quiet" });
      else if (now - unvoicedSince > 2000) setState({ kind: "unclear" });
      else if (s.smoothedFreq) setState({ kind: "ok", note: midiToName(Math.round(freqToMidi(s.smoothedFreq))) });
    });
    // No audio frames at all usually means the browser is holding audio (Safari).
    const iv = setInterval(() => {
      if (mic.session?.suspended) setState({ kind: "suspended" });
    }, 1000);
    return () => {
      unsub();
      clearInterval(iv);
    };
  }, [mic.engine, mic.session]);

  if (state.kind === "idle") return null;
  const msg = {
    suspended: { tone: "text-warn", text: "Your browser paused audio. Tap anywhere on the page to enable it." },
    quiet: { tone: "text-warn", text: "We can't hear you yet — move closer to the microphone or sing a little louder." },
    unclear: { tone: "text-warn", text: "We hear sound but no clear note — sing a steady “ah” on one pitch." },
    ok: { tone: "text-tune", text: `Hearing you${state.note ? ` · ${state.note}` : ""}` },
  }[state.kind];
  return (
    <p role="status" aria-live="polite" className={cx("text-sm", msg.tone)}>
      {msg.text}
    </p>
  );
}
