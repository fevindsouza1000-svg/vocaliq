"use client";
import { useResults, deleteResult } from "@/hooks/useStore";
import type { ExerciseId, ExerciseResult } from "@/lib/exercises/types";
import { midiToName } from "@/lib/audio/notes";
import { findPattern } from "@/lib/exercises/patterns";
import { Card, CardTitle } from "@/components/ui/primitives";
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
