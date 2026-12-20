"use client";
import Link from "next/link";
import { ArrowRight, AudioWaveform, Check, Drum, Lock } from "lucide-react";
import { useProfile, useEquipmentCheck, useResults, useAssessments, updateProfile } from "@/hooks/useStore";
import { ButtonLink, Card, CardTitle, Eyebrow, Pill, cx } from "@/components/ui/primitives";
import { FeatureList } from "@/components/ui/FeatureList";
import { useTodayRoutine } from "@/components/routine/useTodayRoutine";
import { findExercise } from "@/lib/routine/library";
import { EXPERIENCE_OPTIONS, GOAL_OPTIONS, STYLE_OPTIONS, labelFor } from "@/lib/profile/types";

function greeting(): string {
  const h = new Date().getHours();
  return h < 5 ? "Late session" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function DashboardView() {
  const profile = useProfile();
  const equipment = useEquipmentCheck();
  const results = useResults();
  const practised = (results?.length ?? 0) > 0;
  const assessments = useAssessments();
  const assessed = (assessments ?? []).some((a) => a.profile);

  if (profile === undefined) return <div className="h-96 animate-pulse rounded-2xl bg-ink-900" aria-busy="true" />;
  if (profile === null) return <Welcome />;

  const micDone = equipment?.noiseFloorDbfs != null;
  const camDone = !profile.cameraAnalysis || equipment?.cameraOk;

  return (
    <div>
      {!profile.guideDismissed && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brass/30 bg-brass-glow p-5">
          <div>
            <p className="font-display text-2xl text-paper">New here? Start with the 2-minute guide.</p>
            <p className="mt-1 text-sm text-paper-dim">How to allow the microphone, where results appear, and what to try first. If nothing responds, run the device check.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/guide">Read the guide</ButtonLink>
            <ButtonLink href="/check" variant="secondary">
              Device check
            </ButtonLink>
            <button onClick={() => updateProfile({ guideDismissed: true })} className="px-2 text-xs text-paper-mute hover:text-paper">
              Dismiss
            </button>
          </div>
        </div>
      )}
      <header className="mb-10">
        <Eyebrow className="mb-3">{greeting()}</Eyebrow>
        <h1 className="font-display text-4xl leading-[1.05] sm:text-5xl">
          {profile.displayName}, <span className="italic text-paper-dim">let&apos;s hear your voice.</span>
        </h1>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Next steps */}
        <Card className="lg:col-span-2">
          <CardTitle aside={<Pill tone="brass">Getting started</Pill>}>Your next steps</CardTitle>
          <ol className="flex flex-col gap-1">
            <StepRow n={1} done label="Create your singer profile" />
            <StepRow n={2} done={micDone} label="Check your microphone and room noise" href="/assessment#equipment" />
            {profile.cameraAnalysis && <StepRow n={3} done={!!camDone} label="Check camera framing" href="/assessment#equipment" />}
            <StepRow n={profile.cameraAnalysis ? 4 : 3} done={practised} label="Try the measured exercises: pitch matching, sustained note, range" href="/studio#exercises" />
            <StepRow n={profile.cameraAnalysis ? 5 : 4} done={assessed} label="Take the guided vocal assessment" href="/assessment/run" />
            <StepRow n={profile.cameraAnalysis ? 6 : 5} done={assessed} label="Follow your personalised routine" href="/routine" />
          </ol>
        </Card>

        {/* Today */}
        <TodayCard />

        {/* Quick tools */}
        <Link href="/studio" className="group">
          <Card className="h-full transition-colors group-hover:border-ink-500">
            <AudioWaveform className="mb-6 text-brass" strokeWidth={1.4} />
            <h3 className="font-display text-2xl">Live pitch</h3>
            <p className="mt-1 text-sm text-paper-mute">See your pitch, note and cents in real time.</p>
          </Card>
        </Link>
        <Link href="/studio#drone" className="group">
          <Card className="h-full transition-colors group-hover:border-ink-500">
            <Drum className="mb-6 text-brass" strokeWidth={1.4} />
            <h3 className="font-display text-2xl">Sa drone &amp; reference notes</h3>
            <p className="mt-1 text-sm text-paper-mute">Practise sustained swaras or match notes against a steady tonic.</p>
          </Card>
        </Link>
        <Card>
          <h3 className="mb-3 font-display text-2xl">Your profile</h3>
          <div className="flex flex-wrap gap-1.5">
            <Pill>{labelFor(EXPERIENCE_OPTIONS, profile.experience)}</Pill>
            {profile.styles.map((s) => (
              <Pill key={s}>{labelFor(STYLE_OPTIONS, s)}</Pill>
            ))}
          </div>
          <p className="mt-4 text-xs uppercase tracking-[0.16em] text-paper-faint">Goals</p>
          <p className="mt-1 text-sm text-paper-dim">{profile.goals.map((g) => labelFor(GOAL_OPTIONS, g)).join(" · ")}</p>
          <Link href="/settings" className="mt-4 inline-block text-xs text-brass hover:underline">
            Edit profile
          </Link>
        </Card>

        <Card className="lg:col-span-3">
          <CardTitle aside={<span className="text-xs text-paper-mute">We label what isn&apos;t built yet — no simulated results.</span>}>What works today</CardTitle>
          <div className="grid gap-x-10 md:grid-cols-2">
            <FeatureList ids={["onboarding", "micCheck", "cameraCheck", "livePitch", "referenceTones", "pitchAccuracy", "sustainedNote", "vibrato", "range", "recording", "progressHistory"]} />
            <FeatureList ids={["toneFeatures", "tessitura", "faceLandmarks", "posture", "tongueVisibility", "guidedAssessment", "vocalProfile", "aiCoach", "routines", "progress", "cloudSync"]} />
          </div>
        </Card>
      </div>
    </div>
  );
}

function StepRow({ n, done, label, href, locked, note }: { n: number; done: boolean; label: string; href?: string; locked?: boolean; note?: string }) {
  const inner = (
    <div className={cx("flex items-center gap-4 rounded-xl px-3 py-3", href && !done && "hover:bg-ink-850")}>
      <span
        className={cx(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs",
          done ? "border-tune/40 bg-tune/10 text-tune" : locked ? "border-ink-600 text-paper-faint" : "border-brass/50 text-brass",
        )}
      >
        {done ? <Check size={14} /> : locked ? <Lock size={12} /> : n}
      </span>
      <span className={cx("flex-1 text-[15px]", done ? "text-paper-mute line-through decoration-ink-500" : locked ? "text-paper-mute" : "text-paper")}>{label}</span>
      {note && <span className="text-xs text-paper-faint">{note}</span>}
      {href && !done && <ArrowRight size={16} className="text-paper-mute" />}
    </div>
  );
  return <li>{href && !done ? <Link href={href}>{inner}</Link> : inner}</li>;
}

function Welcome() {
  return (
    <div className="grid items-center gap-10 py-6 lg:grid-cols-[1.1fr_1fr] lg:py-16">
      <div>
        <Eyebrow className="mb-5">AI-assisted vocal coaching</Eyebrow>
        <h1 className="font-display text-5xl leading-[1.02] sm:text-6xl">
          Listen to your voice.
          <br />
          <span className="italic text-paper-dim">Understand your technique.</span>
          <br />
          Build a better voice.
        </h1>
        <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-paper-dim">
          VocalIQ measures your pitch, stability and technique in the browser, then shapes daily practice around what it actually hears. No account required — your recordings never leave this device unless you choose.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/onboarding">
            Set up your studio <ArrowRight size={16} />
          </ButtonLink>
          <ButtonLink href="/studio" variant="secondary">
            Try live pitch first
          </ButtonLink>
        </div>
      </div>
      <HeroCurve />
    </div>
  );
}

/** Decorative, clearly illustrative pitch contour (not data). */
function HeroCurve() {
  return (
    <div className="relative rounded-2xl border border-ink-700 bg-ink-900/70 p-6" aria-hidden>
      <svg viewBox="0 0 400 220" className="h-auto w-full">
        {Array.from({ length: 9 }).map((_, i) => (
          <line key={i} x1="0" x2="400" y1={20 + i * 22} y2={20 + i * 22} stroke="rgba(236,230,220,0.06)" />
        ))}
        <path
          d="M10 150 C 40 150, 50 150, 70 148 S 100 108, 130 108 S 160 110, 175 108 S 200 64, 230 64 C 245 63, 250 66, 262 62 C 274 58, 280 66, 292 62 C 304 58, 312 66, 325 62 S 360 108, 390 108"
          fill="none"
          stroke="#d4a35a"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
      <p className="mt-3 text-xs text-paper-faint">Illustration of a pitch contour with vibrato on a held note.</p>
    </div>
  );
}

function TodayCard() {
  const state = useTodayRoutine();
  if (!state) return <Card className="animate-pulse" />;
  const { routine, done } = state;
  const doneCount = routine.items.filter((i) => done.has(i.exerciseId)).length;
  return (
    <Card>
      <CardTitle aside={<Pill tone={doneCount === routine.items.length ? "tune" : "neutral"}>{doneCount}/{routine.items.length}</Pill>}>Today&apos;s training</CardTitle>
      <div className="mb-4 flex items-baseline gap-2">
        <span className="font-display text-6xl text-paper tabular">{routine.totalMinutes}</span>
        <span className="text-paper-mute">minutes</span>
      </div>
      <ul className="mb-5 space-y-1 text-sm">
        {routine.items.slice(0, 5).map((it, i) => (
          <li key={i} className={done.has(it.exerciseId) ? "text-paper-mute line-through decoration-ink-500" : "text-paper-dim"}>
            {it.minutes} min · {findExercise(it.exerciseId)?.title ?? "Rest"}
          </li>
        ))}
      </ul>
      {routine.basis === "goals" && <p className="mb-4 text-xs text-warn">Provisional — based on your goals until you take the assessment.</p>}
      <ButtonLink href="/routine" variant="secondary" className="w-full">
        Open today&apos;s routine
      </ButtonLink>
    </Card>
  );
}
