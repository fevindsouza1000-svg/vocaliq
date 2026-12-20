import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/primitives";
import { FeedbackView } from "@/components/feedback/FeedbackView";

export const metadata: Metadata = { title: "Send feedback" };

export default function FeedbackPage() {
  return (
    <div>
      <PageHeader eyebrow="Help" title="Send feedback">
        Tell us how VocalIQ worked on your device and whether its results matched what you sang. It takes about five minutes; every question is optional.
      </PageHeader>
      <FeedbackView />
    </div>
  );
}
