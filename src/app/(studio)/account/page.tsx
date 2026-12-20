import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/primitives";
import { AccountView } from "@/components/account/AccountView";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <div>
      <PageHeader eyebrow="Account" title="Your account">
        Optional. Sign in to back up your profile and progress and use VocalIQ on more than one device.
      </PageHeader>
      <AccountView />
    </div>
  );
}
