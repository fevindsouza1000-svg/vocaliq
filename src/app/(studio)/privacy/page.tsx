import type { Metadata } from "next";
import { PageHeader, Card } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Privacy" };

const SECTIONS: [string, string[]][] = [
  ["Without an account", [
    "Everything stays in your browser. Nothing you do in VocalIQ is sent to us.",
    "Microphone and camera are analysed live on your device and are never recorded or uploaded.",
  ]],
  ["With an account (only if you agree)", [
    "We store your singer profile (name you chose, experience, styles, goals, practice time), your assessments, saved exercise results and practice history.",
    "We never store audio or video. We store a coarse description of your browser and operating system (for example “Chrome on Android”) — not your IP address.",
    "Each account can only read its own data.",
  ]],
  ["How we use it", [
    "To back up your progress and sync it between your devices.",
    "To improve VocalIQ: we look at combined, anonymised patterns (for example, how accurate pitch matching is on average, which exercises people complete) — never to identify or contact you about your singing.",
    "We don't sell your data or use it for advertising.",
  ]],
  ["Feedback form", [
    "If you send feedback, we store your answers, anything you chose to attach (Device check report, your “Did this match?” answers, an email address) and your browser and operating system family. No audio, video or IP address. If you are signed in, it is linked to your account; deleting your account unlinks it.",
  ]],
  ["Optional AI coach", [
    "If you tick its consent box, a summary of your measurements (no name, no audio or video) is sent to Anthropic's Claude to write coaching text.",
  ]],
  ["Your choices", [
    "Delete your account and all its data at any time from the Account page.",
    "Export or delete the copy in your browser from Settings.",
  ]],
];

export default function PrivacyPage() {
  return (
    <div>
      <PageHeader eyebrow="Help" title="Privacy" />
      <div className="flex flex-col gap-4">
        {SECTIONS.map(([t, items]) => (
          <Card key={t}>
            <h2 className="mb-2 font-display text-2xl">{t}</h2>
            <ul className="space-y-1.5 text-[15px] leading-relaxed text-paper-dim">
              {items.map((i) => (
                <li key={i}>· {i}</li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
