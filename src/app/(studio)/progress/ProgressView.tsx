"use client";
import { LineChart } from "lucide-react";
import { useState } from "react";
import { useResults, deleteResult, usePractice, useAssessments } from "@/hooks/useStore";
import { useToday } from "@/hooks/useToday";
import { BarChart } from "@/components/progress/BarChart";
import { CompareAssessments } from "@/components/progress/CompareAssessments";
import { weeklyBuckets, monthlyBuckets } from "@/lib/progress/aggregate";
import { cx } from "@/components/ui/primitives";
import { PageHeader, Card, CardTitle, ButtonLink, EmptyState, Pill } from "@/components/ui/primitives";
import { FeatureList } from "@/components/ui/FeatureList";
import { TrendChart, type TrendPoint } from "@/components/progress/TrendChart";
import { ConfidenceBadge, DeleteResultButton, MetricTile } from "@/components/exercises/parts";
import { headline, formatDate } from "@/components/exercises/RecentResults";
import { byExercise, conditionsDiffer, practiceDays } from "@/lib/exercises/history";
import { EXERCISES, EXERCISE_ORDER } from "@/lib/exercises/catalog";
import type { ExerciseResult } from "@/lib/exercises/types";

function trend<R extends ExerciseResult>(list: R[], value: (r: R) => number, detail: (r: R) => string): TrendPoint[] {
  return list.map((r, i) => ({
    date: new Date(r.createdAt),
    value: value(r),
    conditionsChanged: i > 0 && conditionsDiffer(list[i - 1].conditions, r.conditions),
    detail: detail(r),
  }));
}

export function ProgressView() {
  const results = useResults();
  const practice = usePractice();
  const assessments = useAssessments();
  const today = useToday();
  const [period, setPeriod] = useState<"week" | "month">("week");
  if (results === undefined || practice === undefined || assessments === undefined || today === null) return <div className="h-96 animate-pulse rounded-2xl bg-ink-900" aria-busy="true" />;

  const header = (
    <PageHeader eyebrow="Progress" title={<>Measured change, <span className="italic text-paper-dim">not noise.</span></>}>
      Every point is a saved measurement. Results recorded with a different microphone or noise level are marked, so you can tell real improvement from a changed setup.
    </PageHeader>
  );

  const activity = [...results, ...practice.map((p) => ({ createdAt: p.completedAt }))];
  if (results.length === 0 && practice.length === 0 && assessments.length === 0) {
    return (
      <div>
        {header}
        <EmptyState icon={<LineChart size={28} strokeWidth={1.4} />} title="No saved results yet" action={<ButtonLink href="/studio#exercises">Go to the exercises</ButtonLink>}>
          Complete a measured exercise in the Practice Studio and press “Save result”. We don&apos;t draw placeholder trends — every point here will be a real measurement.
        </EmptyState>
      </div>
    );
  }

  // Only results with usable confidence go on trend lines.
  const usable = results.filter((r) => r.confidence.level !== "insufficient");
  const match = byExercise(usable, "pitch-match");
  const sustain = byExercise(usable, "sustain");
  const range = byExercise(usable, "range");

  return (
    <div>
      {header}
      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MetricTile label="Routine items done" value={String(practice.length)} sub={`${results.length} saved measurements`} />
        <MetricTile label="Practice days" value={String(practiceDays(activity, 7))} unit="/ 7" sub="last 7 days" />
        <MetricTile label="Practice days" value={String(practiceDays(activity, 30))} unit="/ 30" sub="last 30 days" />
        <MetricTile label="Exercises used" value={String(new Set(results.map((r) => r.exercise)).size)} unit={`/ ${EXERCISE_ORDER.length}`} />
      </div>

      <div className="mb-10 grid gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <div className="mb-3 inline-flex rounded-full border border-ink-600 p-0.5" role="radiogroup" aria-label="Practice period">
            {(["week", "month"] as const).map((p) => (
              <button key={p} role="radio" aria-checked={period === p} onClick={() => setPeriod(p)} className={cx("h-8 rounded-full px-4 text-sm", period === p ? "bg-ink-700 text-paper" : "text-paper-mute hover:text-paper")}>
                {p === "week" ? "Weekly" : "Monthly"}
              </button>
            ))}
          </div>
          <BarChart
            title={period === "week" ? "Routine practice per week" : "Routine practice per month"}
            unit="min"
            bars={(period === "week" ? weeklyBuckets(practice, today, 8) : monthlyBuckets(practice, today, 6)).map((b) => ({ label: b.label, value: b.minutes, detail: `${b.days} practice day${b.days === 1 ? "" : "s"}` }))}
          />
        </div>
        <div className="lg:col-span-2">
          <CompareAssessments assessments={assessments} />
        </div>
        <Trend title="Pitch-matching error" unit="¢" direction="lower is better" pts={trend(match, (r) => r.summary.meanAbsCents, headline)} />
        <Trend title="Sustained-note pitch wander" unit="¢" direction="lower is steadier" pts={trend(sustain, (r) => r.metrics.stabilityCents, headline)} />
        <Trend title="Sustained-note length" unit="s" direction="higher means a longer comfortable hold" pts={trend(sustain, (r) => r.metrics.phonationSec, headline)} format={(v) => v.toFixed(1)} />
        <Trend
          title="Tone harmonicity"
          unit="dB"
          direction="higher is clearer · same microphone only"
          pts={trend(
            sustain.filter((r) => r.tone),
            (r) => r.tone!.hnrDb,
            (r) => `H1–H2 ${r.tone!.h1h2Db.toFixed(1)} dB · ring ${r.tone!.ringDb.toFixed(0)} dB`,
          )}
        />
        <Trend title="Observed range span" unit="semitones" direction="from glide takes" pts={trend(range, (r) => r.metrics.spanSemitones, headline)} />
      </div>

      <Card className="mb-10">
        <CardTitle>History</CardTitle>
        <ul className="divide-y divide-ink-700/70">
          {[...results].reverse().map((r, i, arr) => {
            const prev = arr.slice(i + 1).find((p) => p.exercise === r.exercise);
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-paper">
                    {EXERCISES[r.exercise].title} <span className="ml-2 font-mono text-paper-dim tabular">{headline(r)}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-paper-mute">
                    {formatDate(r.createdAt)} · {r.conditions.micLabel ?? "Unknown mic"}
                    {r.conditions.noiseFloorDbfs != null && ` · room ${r.conditions.noiseFloorDbfs} dBFS`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {prev && conditionsDiffer(prev.conditions, r.conditions) && <Pill tone="warn">Setup changed</Pill>}
                  <ConfidenceBadge c={r.confidence} />
                  <DeleteResultButton onDelete={() => deleteResult(r.id)} />
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <h3 className="mb-2 font-display text-xl">Coming next</h3>
        <FeatureList ids={["cloudSync", "agility"]} />
      </Card>
    </div>
  );
}

function Trend({ title, unit, direction, pts, format }: { title: string; unit: string; direction: string; pts: TrendPoint[]; format?: (v: number) => string }) {
  if (pts.length < 2) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-600 p-5">
        <p className="font-display text-xl text-paper-dim">{title}</p>
        <p className="mt-2 text-sm text-paper-mute">{pts.length === 0 ? "No saved results for this yet." : "One result saved. A trend appears after your second."}</p>
      </div>
    );
  }
  return <TrendChart title={title} unit={unit} direction={direction} points={pts} format={format} />;
}
