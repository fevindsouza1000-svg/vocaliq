"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Camera, Lock, MicOff } from "lucide-react";
import { Wordmark } from "@/components/shell/Wordmark";
import { Button, Eyebrow, cx } from "@/components/ui/primitives";
import { ChoiceCard, Chip, toggle } from "@/components/onboarding/Choice";
import {
  EXPERIENCE_OPTIONS,
  STYLE_OPTIONS,
  GOAL_OPTIONS,
  PRACTICE_TIME_OPTIONS,
  defaultNotation,
  labelFor,
  type Experience,
  type Goal,
  type SingingStyle,
} from "@/lib/profile/types";
import { DEFAULT_A4 } from "@/lib/audio/notes";
import { saveProfile, useProfile } from "@/hooks/useStore";

const STEPS = ["name", "experience", "styles", "goals", "time", "camera", "review"] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const existing = useProfile();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [name, setName] = useState("");
  const [experience, setExperience] = useState<Experience | null>(null);
  const [styles, setStyles] = useState<SingingStyle[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [camera, setCamera] = useState<boolean | null>(null);

  const id = STEPS[step];
  const canNext =
    (id === "name" && name.trim().length > 0) ||
    (id === "experience" && experience) ||
    (id === "styles" && styles.length > 0) ||
    (id === "goals" && goals.length > 0) ||
    (id === "time" && minutes) ||
    (id === "camera" && camera !== null) ||
    id === "review";

  function go(delta: number) {
    setDir(delta);
    setStep((s) => Math.max(0, Math.min(STEPS.length - 1, s + delta)));
  }

  function finish() {
    if (!experience || !minutes || camera === null) return;
    const now = new Date().toISOString();
    saveProfile({
      schemaVersion: 1,
      displayName: name.trim(),
      experience,
      styles,
      goals,
      dailyMinutes: minutes,
      cameraAnalysis: camera,
      a4: existing?.a4 ?? DEFAULT_A4,
      saMidi: existing?.saMidi ?? null,
      notation: defaultNotation(styles),
      createdAt: existing?.createdAt ?? now,
    });
    router.push("/");
  }

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 py-5 sm:px-10">
        <Wordmark />
        <span className="font-mono text-xs text-paper-mute tabular">
          {String(step + 1).padStart(2, "0")} / {String(STEPS.length).padStart(2, "0")}
        </span>
      </header>
      <div className="mx-5 h-px bg-ink-700 sm:mx-10">
        <motion.div className="h-px bg-brass" animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} transition={{ ease: [0.22, 1, 0.36, 1], duration: 0.5 }} />
      </div>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 py-10 sm:py-16">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={id}
            custom={dir}
            initial={{ opacity: 0, x: dir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -24 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1"
          >
            {id === "name" && (
              <Step eyebrow="Welcome to your vocal studio" title="What should we call you?">
                <p className="mb-6 text-paper-dim">
                  VocalIQ listens to your voice, measures what can genuinely be measured, and builds practice around it. Let&apos;s start with a few questions so your training fits you.
                </p>
                <label className="block">
                  <span className="sr-only">Display name</span>
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && canNext && go(1)}
                    maxLength={40}
                    placeholder="Your name or a nickname"
                    className="w-full border-b border-ink-600 bg-transparent pb-3 font-display text-3xl text-paper placeholder:text-paper-faint focus:border-brass focus:outline-none"
                  />
                </label>
              </Step>
            )}

            {id === "experience" && (
              <Step eyebrow="Experience" title="How would you describe your singing experience?">
                <div className="grid gap-2.5">
                  {EXPERIENCE_OPTIONS.map((o) => (
                    <ChoiceCard key={o.value} label={o.label} hint={o.hint} selected={experience === o.value} onClick={() => setExperience(o.value)} />
                  ))}
                </div>
              </Step>
            )}

            {id === "styles" && (
              <Step eyebrow="Style" title="Which styles do you sing?" sub="Choose all that apply. Hindustani or Carnatic enables sargam notation and Sa-based practice.">
                <div className="flex flex-wrap gap-2">
                  {STYLE_OPTIONS.map((o) => (
                    <Chip key={o.value} selected={styles.includes(o.value)} onClick={() => setStyles((s) => toggle(s, o.value))}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </Step>
            )}

            {id === "goals" && (
              <Step eyebrow="Goals" title="What do you want to work on?" sub="Your assessment results will refine these priorities.">
                <div className="flex flex-wrap gap-2">
                  {GOAL_OPTIONS.map((o) => (
                    <Chip key={o.value} selected={goals.includes(o.value)} onClick={() => setGoals((g) => toggle(g, o.value))}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </Step>
            )}

            {id === "time" && (
              <Step eyebrow="Practice time" title="How much time can you practise each day?" sub="Consistency matters more than length. You can change this any time.">
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {PRACTICE_TIME_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={minutes === m}
                      onClick={() => setMinutes(m)}
                      className={cx(
                        "flex h-20 flex-col items-center justify-center rounded-xl border transition-colors",
                        minutes === m ? "border-brass/60 bg-brass-glow" : "border-ink-700 bg-ink-900 hover:border-ink-500",
                      )}
                    >
                      <span className="font-display text-3xl text-paper tabular">{m}</span>
                      <span className="text-[11px] text-paper-mute">min</span>
                    </button>
                  ))}
                </div>
              </Step>
            )}

            {id === "camera" && (
              <Step eyebrow="Camera analysis" title="Would you like visual technique feedback?">
                <p className="mb-6 text-paper-dim">
                  With your camera, VocalIQ can observe visible mouth opening, jaw movement and posture during exercises. It cannot see inside your mouth or throat, and it never records video.
                </p>
                <div className="grid gap-2.5">
                  <ChoiceCard
                    selected={camera === true}
                    onClick={() => setCamera(true)}
                    label="Yes, include camera exercises"
                    hint="The camera only turns on when you start a visual exercise. Frames are analysed on your device."
                  />
                  <ChoiceCard selected={camera === false} onClick={() => setCamera(false)} label="Microphone only" hint="You can enable camera exercises later in Settings." />
                </div>
                <ul className="mt-8 grid gap-3 text-sm text-paper-mute sm:grid-cols-3">
                  <li className="flex gap-2">
                    <Lock size={15} className="mt-0.5 shrink-0 text-brass" /> No account needed; data stays in this browser.
                  </li>
                  <li className="flex gap-2">
                    <MicOff size={15} className="mt-0.5 shrink-0 text-brass" /> No background listening. Ever.
                  </li>
                  <li className="flex gap-2">
                    <Camera size={15} className="mt-0.5 shrink-0 text-brass" /> Nothing is uploaded unless you choose to save it.
                  </li>
                </ul>
              </Step>
            )}

            {id === "review" && (
              <Step eyebrow="Ready" title={`Your studio is ready, ${name.trim()}.`}>
                <dl className="divide-y divide-ink-700 rounded-xl border border-ink-700">
                  <Row k="Experience" v={experience ? labelFor(EXPERIENCE_OPTIONS, experience) : "—"} onEdit={() => (setDir(-1), setStep(1))} />
                  <Row k="Styles" v={styles.map((s) => labelFor(STYLE_OPTIONS, s)).join(", ")} onEdit={() => (setDir(-1), setStep(2))} />
                  <Row k="Goals" v={goals.map((g) => labelFor(GOAL_OPTIONS, g)).join(", ")} onEdit={() => (setDir(-1), setStep(3))} />
                  <Row k="Daily practice" v={`${minutes} minutes`} onEdit={() => (setDir(-1), setStep(4))} />
                  <Row k="Camera" v={camera ? "Included" : "Microphone only"} onEdit={() => (setDir(-1), setStep(5))} />
                </dl>
                <p className="mt-6 text-sm text-paper-mute">
                  Next, read the 2-minute guide on your dashboard, check your microphone, and take the vocal assessment. Your personalised routine is built from what we actually measure — not from these answers alone.
                </p>
              </Step>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-12 flex items-center justify-between">
          <Button variant="ghost" onClick={() => go(-1)} disabled={step === 0} className={step === 0 ? "invisible" : ""}>
            <ArrowLeft size={16} /> Back
          </Button>
          {id === "review" ? (
            <Button onClick={finish}>
              Enter the studio <ArrowRight size={16} />
            </Button>
          ) : (
            <Button onClick={() => go(1)} disabled={!canNext}>
              Continue <ArrowRight size={16} />
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}

function Step({ eyebrow, title, sub, children }: { eyebrow: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section>
      <Eyebrow className="mb-4">{eyebrow}</Eyebrow>
      <h1 className="mb-4 font-display text-4xl leading-[1.08] text-paper sm:text-[44px]">{title}</h1>
      {sub && <p className="mb-8 text-paper-dim">{sub}</p>}
      {!sub && <div className="mb-6" />}
      {children}
    </section>
  );
}

function Row({ k, v, onEdit }: { k: string; v: string; onEdit: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3.5">
      <dt className="w-32 shrink-0 text-sm text-paper-mute">{k}</dt>
      <dd className="flex-1 text-sm text-paper">{v}</dd>
      <button onClick={onEdit} className="text-xs text-brass hover:underline">
        Edit
      </button>
    </div>
  );
}
