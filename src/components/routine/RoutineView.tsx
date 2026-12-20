"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Coffee, ExternalLink, HeartPulse, ListChecks } from "lucide-react";
import { logPractice, unlogPractice } from "@/hooks/useStore";
import { findExercise } from "@/lib/routine/library";
import { exerciseEvidence } from "@/lib/routine/evidence";
import { LEVEL_LABEL } from "@/lib/evidence/sources";
import { Cite } from "@/components/exercises/parts";
import { REST_ID, type RoutineItem } from "@/lib/routine/generate";
import { practiceStreak } from "@/lib/exercises/history";
import { SAFETY_NOTE } from "@/lib/exercises/catalog";
import { ButtonLink, Card, EmptyState, Eyebrow, Notice, Pill, cx } from "@/components/ui/primitives";
import { Timer } from "./Timer";
import { useTodayRoutine } from "./useTodayRoutine";

const BLOCK_LABEL: Record<string, string> = {
  warmup: "Warm-up",
  cooldown: "Cool-down",
  song: "Song application",
  rest: "Rest",
  "pitch-accuracy": "Pitch accuracy",
  "pitch-stability": "Stability",
  breath: "Breath",
  range: "Range",
  "tone-clarity": "Tone",
  vibrato: "Vibrato",
  intonation: "Intonation",
  agility: "Agility",
  register: "Register coordination",
  articulation: "Articulation",
  posture: "Posture & release",
};

export function RoutineView() {
  const [gentle, setGentle] = useState(false);
  const state = useTodayRoutine(gentle);
  const [open, setOpen] = useState<number | null>(0);

  if (state === undefined) return <div className="h-96 animate-pulse rounded-2xl bg-ink-900" aria-busy="true" />;
  if (state === null)
    return (
      <EmptyState icon={<ListChecks size={28} strokeWidth={1.4} />} title="Set up your profile first" action={<ButtonLink href="/onboarding">Set up your studio</ButtonLink>}>
        Your routine uses your experience, style, goals and available time.
      </EmptyState>
    );

  const { routine, today, done } = state;
  const doneCount = routine.items.filter((i) => done.has(i.exerciseId)).length;
  const doneMin = routine.items.filter((i) => done.has(i.exerciseId)).reduce((s, i) => s + i.minutes, 0);
  const streak = practiceStreak(state.practiceDates, today);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow className="mb-2">Today&apos;s vocal training</Eyebrow>
          <p className="font-display text-5xl leading-none text-paper tabular">
            {routine.totalMinutes} <span className="text-2xl text-paper-mute">minutes</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone={streak > 0 ? "brass" : "neutral"}>
            {streak} day{streak === 1 ? "" : "s"} in a row
          </Pill>
          <Pill tone={doneCount === routine.items.length ? "tune" : "neutral"}>
            {doneCount}/{routine.items.length} done · {doneMin} min
          </Pill>
        </div>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-ink-700" role="progressbar" aria-label="Routine progress" aria-valuenow={doneCount} aria-valuemax={routine.items.length}>
        <div className="h-full bg-brass transition-[width] duration-500" style={{ width: `${(doneCount / routine.items.length) * 100}%` }} />
      </div>

      {routine.basis === "goals" ? (
        <Notice tone="warn">
          Provisional routine, based on your goals only.{" "}
          <Link href="/assessment/run" className="underline">
            Take the assessment
          </Link>{" "}
          and it will be rebuilt around what we actually measure in your voice.
        </Notice>
      ) : (
        <p className="text-sm text-paper-mute">
          Built from your latest assessment, your goals and your {routine.totalMinutes / (routine.gentle ? 0.5 : 1)}-minute budget. It changes daily and updates when you reassess.
        </p>
      )}

      <label className={cx("flex cursor-pointer items-start gap-3 rounded-xl border p-4", gentle ? "border-warn/40 bg-warn/5" : "border-ink-700")}>
        <input type="checkbox" checked={gentle} onChange={(e) => setGentle(e.target.checked)} className="mt-1 accent-[#d4a35a]" />
        <span className="text-sm">
          <span className="text-paper">My voice feels tired today</span>
          <span className="mt-0.5 block text-paper-mute">Switches to a shorter, gentle-only routine. If hoarseness lasts more than four weeks, or comes with pain or trouble breathing or swallowing, see an ENT doctor rather than practising through it.</span>
        </span>
      </label>

      <ol className="flex flex-col gap-3" aria-label="Today's routine">
        {routine.items.map((item, i) => (
          <RoutineCard key={`${item.exerciseId}-${i}`} n={i + 1} item={item} done={done.has(item.exerciseId)} open={open === i} onToggle={() => setOpen(open === i ? null : i)} today={today} />
        ))}
      </ol>

      <Card>
        <HeartPulse className="mb-3 text-brass" strokeWidth={1.4} />
        <p className="text-sm leading-relaxed text-paper-dim">{SAFETY_NOTE}</p>
      </Card>
    </div>
  );
}

function RoutineCard({ n, item, done, open, onToggle, today }: { n: number; item: RoutineItem; done: boolean; open: boolean; onToggle: () => void; today: string }) {
  const ex = item.exerciseId === REST_ID ? null : findExercise(item.exerciseId);
  const title = ex?.title ?? "Rest";
  const toggleDone = () => (done ? unlogPractice(today, item.exerciseId) : logPractice({ date: today, exerciseId: item.exerciseId, seconds: item.minutes * 60, completedAt: new Date().toISOString() }));

  return (
    <li className={cx("rounded-2xl border bg-ink-900/80 transition-colors", done ? "border-tune/25" : "border-ink-700")}>
      <div className="flex items-center gap-4 p-4 sm:p-5">
        <button
          onClick={toggleDone}
          aria-pressed={done}
          aria-label={done ? `${n}. ${title}: done — mark not done` : `${n}. Mark ${title} complete`}
          className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-mono text-xs", done ? "border-tune/50 bg-tune/15 text-tune" : "border-ink-500 text-paper-mute hover:border-brass hover:text-brass")}
        >
          {done ? <Check size={15} /> : n}
        </button>
        <button onClick={onToggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left">
          <span className="min-w-0">
            <span className="block text-[11px] uppercase tracking-[0.16em] text-paper-mute">{BLOCK_LABEL[item.block] ?? item.block}</span>
            <span className={cx("block truncate font-display text-xl", done ? "text-paper-mute" : "text-paper")}>{title}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            <span className="font-mono text-sm text-paper-dim tabular">{item.minutes} min</span>
            <ChevronDown size={16} className={cx("text-paper-mute transition-transform", open && "rotate-180")} />
          </span>
        </button>
      </div>
      {open && (
        <div className="border-t border-ink-700 p-4 sm:p-5">
          <p className="mb-4 rounded-xl bg-ink-850 px-4 py-3 text-sm text-paper-dim">
            <span className="text-brass">Why today: </span>
            {item.reason}
          </p>
          {ex ? (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-4 text-sm leading-relaxed text-paper-dim">
                <p className="text-paper">{ex.what}</p>
                <Field t="Why it matters">{ex.why}</Field>
                <Field t="How">
                  <ol className="list-decimal space-y-1 pl-4">
                    {ex.how.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ol>
                </Field>
              </div>
              <div className="space-y-4 text-sm leading-relaxed text-paper-dim">
                <Field t="Repetitions">{ex.reps}</Field>
                <Field t="Listen for">
                  <ul>{ex.listenFor.map((h) => <li key={h}>· {h}</li>)}</ul>
                </Field>
                <Field t="Avoid">
                  <ul>{ex.avoid.map((h) => <li key={h}>· {h}</li>)}</ul>
                </Field>
                <EvidenceNote id={ex.id} />
                {ex.tool && (
                  <Link href={ex.tool.href} className="inline-flex items-center gap-1.5 text-brass hover:underline">
                    {ex.tool.label} <ExternalLink size={13} />
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-paper-dim">
              <Coffee size={15} className="text-brass" /> Stay silent, breathe easily, sip water.
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-ink-700 pt-4">
            <Timer seconds={item.minutes * 60} onElapsed={() => !done && toggleDone()} />
          </div>
        </div>
      )}
    </li>
  );
}

function Field({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[11px] uppercase tracking-[0.16em] text-paper-mute">{t}</p>
      {children}
    </div>
  );
}

function EvidenceNote({ id }: { id: string }) {
  const e = exerciseEvidence(id);
  const tone = e.level === "trial" || e.level === "guideline" || e.level === "studies" ? "tune" : e.level === "limited" ? "warn" : "neutral";
  return (
    <div>
      <p className="mb-1 text-[11px] uppercase tracking-[0.16em] text-paper-mute">Evidence</p>
      <Pill tone={tone}>{LEVEL_LABEL[e.level].label}</Pill>
      <p className="mt-1.5 text-xs leading-relaxed text-paper-mute">
        {e.note}
        {e.sources.length > 0 && <Cite ids={e.sources} />}
      </p>
    </div>
  );
}
