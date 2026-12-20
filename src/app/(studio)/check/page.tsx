import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/primitives";
import { DeviceCheck } from "@/components/check/DeviceCheck";

export const metadata: Metadata = { title: "Device check" };

export default function CheckPage() {
  return (
    <div>
      <PageHeader eyebrow="Help" title="Device check">
        If the microphone or camera doesn&apos;t seem to work, run these checks. They show exactly which step fails — copy the report and send it to us.
      </PageHeader>
      <DeviceCheck />
    </div>
  );
}
