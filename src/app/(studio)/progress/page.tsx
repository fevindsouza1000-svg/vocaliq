import type { Metadata } from "next";
import { LineChart } from "lucide-react";
import { PageHeader, Card, ButtonLink, EmptyState } from "@/components/ui/primitives";
import { FeatureList } from "@/components/ui/FeatureList";

export const metadata: Metadata = { title: "Progress" };

export default function ProgressPage() {
  return (
    <div>
      <PageHeader eyebrow="Progress" title={<>Measured change, <span className="italic text-paper-dim">not noise.</span></>}>
        Progress compares like with like: the same exercise, flagged when your microphone, room noise or setup differ between sessions, so you can tell real improvement from changed conditions.
      </PageHeader>
      <EmptyState icon={<LineChart size={28} strokeWidth={1.4} />} title="No history yet" action={<ButtonLink href="/assessment">Start with the equipment check</ButtonLink>}>
        Charts appear after your first assessment. We don&apos;t draw placeholder trends — every point will be a real measurement.
      </EmptyState>
      <Card className="mt-10">
        <h3 className="mb-2 font-display text-xl">What will be tracked</h3>
        <ul className="mb-5 grid gap-x-8 gap-y-1.5 text-sm text-paper-dim sm:grid-cols-2">
          <li>Pitch accuracy and stability over time</li>
          <li>Comfortable range</li>
          <li>Sustained-note duration</li>
          <li>Vibrato rate and extent</li>
          <li>Exercise completion and practice consistency</li>
          <li>Side-by-side comparison of two assessments</li>
        </ul>
        <FeatureList ids={["progress"]} />
      </Card>
    </div>
  );
}
