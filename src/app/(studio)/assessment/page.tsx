import type { Metadata } from "next";
import { Camera } from "lucide-react";
import { PageHeader, Card, CardTitle, StatusBadge, Eyebrow, Pill, ButtonLink } from "@/components/ui/primitives";
import { MicCheck } from "@/components/media/MicCheck";
import { CameraCheck } from "@/components/media/CameraCheck";
import { ASSESSMENT_STEPS } from "@/lib/assessment/plan";
import { FEATURES, type FeatureStatus } from "@/lib/features";

export const metadata: Metadata = { title: "Vocal Assessment" };

function stepStatus(requires: (keyof typeof FEATURES)[]): FeatureStatus {
  const s: FeatureStatus[] = requires.map((r) => FEATURES[r].status);
  // Measurements may exist before the guided runner does; a step only becomes available with both.
  if (s.every((x) => x === "available")) return requires.includes("onboarding") || (FEATURES.guidedAssessment.status as FeatureStatus) === "available" ? "available" : "in-development";
  if (s.some((x) => x === "in-development")) return "in-development";
  return "planned";
}

export default function AssessmentPage() {
  return (
    <div>
      <PageHeader eyebrow="Vocal Assessment" title={<>A structured listen, <span className="italic text-paper-dim">step by step.</span></>}>
        The assessment takes about 20 minutes. Each step measures specific, explainable things, and every result will carry a confidence level. Start with an equipment check — a quiet room and a working microphone make every measurement more trustworthy.
      </PageHeader>

      <section className="mb-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brass/30 bg-brass-glow p-6">
        <div>
          <h2 className="font-display text-2xl text-paper">Guided assessment</h2>
          <p className="mt-1 max-w-xl text-sm text-paper-dim">Seven short measured steps, about 15–20 minutes. Builds your vocal profile and the routine that follows from it.</p>
        </div>
        <ButtonLink href="/assessment/run">Start assessment</ButtonLink>
      </section>

      <section id="equipment" className="mb-12 scroll-mt-20">
        <Eyebrow className="mb-4">Step 0 · Equipment check</Eyebrow>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardTitle aside={<StatusBadge status="available" />}>Microphone</CardTitle>
            <p className="mb-5 text-sm leading-relaxed text-paper-dim">
              We switch off your browser&apos;s voice-call processing (echo cancellation, noise suppression, auto-gain) because it alters pitch and loudness. A wired headset or USB microphone works best.
            </p>
            <MicCheck />
          </Card>
          <Card>
            <CardTitle aside={<Pill>Optional</Pill>}>Camera</CardTitle>
            <p className="mb-5 text-sm leading-relaxed text-paper-dim">
              Check your framing for the visual exercises. Automated mouth and posture analysis arrives in Phase 3; today this is a preview only. Skip it for a microphone-only assessment.
            </p>
            <CameraCheck />
          </Card>
        </div>
      </section>

      <section className="mb-12">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>The assessment</Eyebrow>
          <span className="text-xs text-paper-mute">Steps marked “Planned” are skipped automatically until their analysis is built and tested.</span>
        </div>
        <ol className="grid gap-3 md:grid-cols-2">
          {ASSESSMENT_STEPS.map((s, i) => (
            <li key={s.id} className="flex gap-4 rounded-2xl border border-ink-700 bg-ink-900/60 p-5">
              <span className="font-display text-3xl leading-none text-paper-faint tabular">{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-[15px] font-medium text-paper">
                    {s.title} {s.camera && <Camera size={14} className="text-paper-mute" aria-label="Camera step" />}
                  </h3>
                  <StatusBadge status={stepStatus(s.requires)} />
                </div>
                <p className="text-sm text-paper-dim">{s.instruction}</p>
                <p className="mt-2 text-xs text-paper-mute">Measures: {s.measures.join(" · ")}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <Eyebrow className="mb-4">What a microphone and camera can — and can&apos;t — tell us</Eyebrow>
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <h3 className="mb-3 font-display text-xl text-tune">Measurable from audio</h3>
            <ul className="space-y-1.5 text-sm text-paper-dim">
              <li>Pitch (F0), accuracy in cents, stability and drift</li>
              <li>Vibrato rate and extent on sustained notes</li>
              <li>Observed range across exercises</li>
              <li>Loudness contour, phrase length and pauses</li>
              <li>Spectral brightness, harmonic-to-noise ratio and other acoustic correlates of tone</li>
            </ul>
          </Card>
          <Card>
            <h3 className="mb-3 font-display text-xl text-warn">Only indicated, never diagnosed</h3>
            <ul className="space-y-1.5 text-sm text-paper-dim">
              <li>Breath support — inferred from phrase and intensity patterns, not measured directly</li>
              <li>Resonance &ldquo;placement&rdquo; and nasality — acoustic correlates only</li>
              <li>Tongue position — only the visible tongue tip, when it is visible</li>
              <li>Internal anatomy (vocal folds, soft palate, larynx) cannot be seen or measured</li>
              <li>Vocal health — VocalIQ is not a medical tool. Persistent hoarseness or pain needs a voice clinician.</li>
            </ul>
          </Card>
        </div>
      </section>
    </div>
  );
}
