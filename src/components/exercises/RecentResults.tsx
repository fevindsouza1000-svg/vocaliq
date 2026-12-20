"use client";
import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useResults, deleteResult, setResultFeedback } from "@/hooks/useStore";
import { FEEDBACK_REASONS, type ExerciseId, type ExerciseResult } from "@/lib/exercises/types";
import { midiToName } from "@/lib/audio/notes";
import { findPattern } from "@/lib/exercises/patterns";
import { Card, CardTitle, cx } from "@/components/ui/primitives";
import { ConfidenceBadge, DeleteResultButton } from "./parts";

/** One-line headline for a saved result. Shared with My Voice and Progress. */
export function headline(r: ExerciseResult): string {
  switch (r.exercise) {
    case "pitch-match":
      return `±${r.summary.meanAbsCents.toFixed(0)}¢ average error · ${r.summary.withinTolPct.toFixed(0)}% within ±25¢${r.summary.tendency !== "none" ? ` · tends ${r.summary.tendency}` : ""}`;
    case "sustain": {
      const v = r.metrics.vibrato;
      return `${r.metrics.phonationSec.toFixed(1)} s held · ±${r.metrics.stabilityCents.toFixed(0)}¢ wander · ${v.detected ? `vibrato ${v.rateHz!.toFixed(1)} Hz ±${v.extentCents!.toFixed(0)}¢` : "straight tone"}`;
    }
    case "pattern":
      return `${r.metrics.hits}/${r.metrics.total} notes hit${r.metrics.meanAbsCents !== null ? ` · ±${r.metrics.meanAbsCents.toFixed(0)}¢ average` : ""} · ${findPattern(r.patternId)?.title ?? r.patternId}`;
    case "range":
      return `${midiToName(r.metrics.lowMidi)} – ${midiToName(r.metrics.highMidi)} · ${Math.round(r.metrics.spanSemitones)} semitones observed`;
  }
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/**
 * "Did this match what you sang?" — the singer's verdict is stored with the result
 * (and synced only if they chose cloud backup), so measurements can be checked
 * against real singers' experience.
 */
export function ResultFeedbackRow({ r }: { r: ExerciseResult }) {
  const [asking, setAsking] = useState(false);
  const fb = r.feedback;
  const set = (verdict: "right" | "off", reason?: (typeof FEEDBACK_REASONS)[number]["id"]) => setResultFeedback(r.id, { verdict, reason, at: new Date().toISOString() });
  if (fb && !asking)
    return (
      <p className="mt-1.5 text-xs text-paper-mute">
        You said: {fb.verdict === "right" ? "matched what you sang" : (FEEDBACK_REASONS.find((x) => x.id === fb.reason)?.label ?? "something was off")} ·{" "}
        <button className="underline underline-offset-2 hover:text-paper" onClick={() => setAsking(true)}>
          change
        </button>
      </p>
    );
  return (
    <div className="mt-1.5 text-xs text-paper-mute">
      <span className="mr-2">Did this match what you sang?</span>
      <button aria-label="Yes, it matched" onClick={() => (set("right"), setAsking(false))} className={cx("mr-1 inline-flex h-7 items-center gap-1 rounded-full border px-2.5 hover:text-paper", fb?.verdict === "right" ? "border-tune text-tune" : "border-ink-600")}>
        <ThumbsUp size={12} /> Yes
      </button>
      <details className="inline-block align-top">
        <summary aria-label="No, something was off" className={cx("inline-flex h-7 cursor-pointer list-none items-center gap-1 rounded-full border px-2.5 hover:text-paper", fb?.verdict === "off" ? "border-warn text-warn" : "border-ink-600")}>
          <ThumbsDown size={12} /> Not quite
        </summary>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {FEEDBACK_REASONS.map((x) => (
            <button key={x.id} onClick={() => (set("off", x.id), setAsking(false))} className="h-7 rounded-full border border-ink-600 px-2.5 hover:border-brass hover:text-paper">
              {x.label}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}

export function RecentResults({ exercise }: { exercise: ExerciseId }) {
  const results = useResults();
  const mine = (results ?? []).filter((r) => r.exercise === exercise).slice(-5).reverse();
  if (mine.length === 0) return null;
  return (
    <Card>
      <CardTitle>Recent saved results</CardTitle>
      <ul className="divide-y divide-ink-700/70">
        {mine.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-mono text-sm text-paper tabular">{headline(r)}</p>
              <p className="mt-0.5 text-xs text-paper-mute">
                {formatDate(r.createdAt)} · {r.conditions.micLabel ?? "Unknown mic"}
              </p>
              <ResultFeedbackRow r={r} />
            </div>
            <div className="flex items-center gap-2">
              <ConfidenceBadge c={r.confidence} />
              <DeleteResultButton onDelete={() => deleteResult(r.id)} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
