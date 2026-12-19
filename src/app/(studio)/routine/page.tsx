import type { Metadata } from "next";
import { ListChecks, HeartPulse } from "lucide-react";
import { PageHeader, Card, ButtonLink, EmptyState, Eyebrow } from "@/components/ui/primitives";
import { FeatureList } from "@/components/ui/FeatureList";

export const metadata: Metadata = { title: "My Routine" };

const TRACKS = [
  ["Beginner", "Understanding pitch · matching notes · basic breathing · vowels · gentle warm-ups"],
  ["Intermediate", "Register transitions · pitch stability · sustained notes · vibrato · agility · resonance exploration"],
  ["Advanced", "Dynamic control · complex runs · articulation · register coordination · performance"],
  ["Hindustani", "Sa identification · drone practice · sargam · aroha/avaroha · alankar · meend · gamak · sustained swara"],
  ["Western", "Scales · arpeggios · intervals · chest/head coordination · vowel modification · melisma"],
];

export default function RoutinePage() {
  return (
    <div>
      <PageHeader eyebrow="My Routine" title={<>Practice built <span className="italic text-paper-dim">from your voice.</span></>}>
        Your daily routine is generated from your assessment results, experience, style, goals and available time — so no two singers get the same plan.
      </PageHeader>

      <EmptyState icon={<ListChecks size={28} strokeWidth={1.4} />} title="Your routine is waiting on your assessment" action={<ButtonLink href="/studio" variant="secondary">Practise freely in the Studio</ButtonLink>}>
        We won&apos;t hand you a generic routine dressed up as personal. Once the assessment is available, your first routine will prioritise the areas it actually finds.
      </EmptyState>

      <div className="mt-10 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div>
          <Eyebrow className="mb-4">Training pathways</Eyebrow>
          <div className="grid gap-3">
            {TRACKS.map(([t, d]) => (
              <div key={t} className="rounded-2xl border border-ink-700/70 p-5">
                <h3 className="font-display text-xl text-paper-dim">{t}</h3>
                <p className="mt-1 text-sm text-paper-mute">{d}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-5">
          <Card>
            <HeartPulse className="mb-3 text-brass" strokeWidth={1.4} />
            <h3 className="mb-2 font-display text-xl">Train safely</h3>
            <p className="text-sm leading-relaxed text-paper-dim">
              Never sing through pain. Stop and rest if your voice feels tired, scratchy or strained. If hoarseness, pain or loss of range lasts more than two weeks, see an ENT or voice clinician.
            </p>
          </Card>
          <Card>
            <h3 className="mb-2 font-display text-xl">Build status</h3>
            <FeatureList ids={["routines", "aiCoach", "guidedAssessment"]} />
          </Card>
        </div>
      </div>
    </div>
  );
}
