import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { PageHeader, Card, ButtonLink, EmptyState } from "@/components/ui/primitives";
import { FeatureList } from "@/components/ui/FeatureList";

export const metadata: Metadata = { title: "My Voice" };

const SECTIONS = [
  ["Range", "Observed range vs. comfortable tessitura, from several exercises — never a voice type from one recording."],
  ["Pitch", "Accuracy in cents, sharp/flat tendency and stability on held notes."],
  ["Tone", "Brightness, harmonic balance and breathiness indicators, with what each means."],
  ["Vibrato", "Rate, extent and regularity on sustained notes."],
  ["Agility", "Clarity and accuracy of runs, jumps and transitions."],
  ["Breath", "Phrase length and intensity consistency — indicators, not direct measurements."],
  ["Visible technique", "Mouth opening per vowel, jaw movement and posture (camera, optional)."],
  ["Strengths & focus areas", "Evidence-based observations, each with a confidence level."],
];

export default function VoicePage() {
  return (
    <div>
      <PageHeader eyebrow="My Voice" title={<>Your vocal profile</>}>
        Built from your assessment. Every measurement will show how confident we are and when there wasn&apos;t enough data to say.
      </PageHeader>
      <EmptyState
        icon={<UserRound size={28} strokeWidth={1.4} />}
        title="No vocal profile yet"
        action={<ButtonLink href="/assessment">Go to assessment</ButtonLink>}
      >
        Your profile appears once you complete the guided assessment. The assessment engine is in development; meanwhile, run the equipment check so you&apos;re ready.
      </EmptyState>

      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SECTIONS.map(([t, d]) => (
          <div key={t} className="rounded-2xl border border-ink-700/70 p-5">
            <h3 className="mb-1 font-display text-xl text-paper-dim">{t}</h3>
            <p className="text-sm leading-relaxed text-paper-mute">{d}</p>
          </div>
        ))}
      </div>

      <Card className="mt-10">
        <h3 className="mb-2 font-display text-xl">Build status</h3>
        <FeatureList ids={["range", "pitchAccuracy", "toneFeatures", "vibrato", "faceLandmarks", "vocalProfile"]} />
      </Card>
    </div>
  );
}
