import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/primitives";
import { VoiceView } from "@/components/voice/VoiceView";

export const metadata: Metadata = { title: "My Voice" };

export default function VoicePage() {
  return (
    <div>
      <PageHeader eyebrow="My Voice" title={<>Your vocal profile</>}>
        Built from measured exercises. Every item shows its confidence and what it&apos;s based on — and says so when there isn&apos;t enough data.
      </PageHeader>
      <VoiceView />
    </div>
  );
}
