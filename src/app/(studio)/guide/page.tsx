import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Card, ButtonLink } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "How to use VocalIQ" };

const STEPS: { title: string; body: React.ReactNode; link?: { href: string; label: string } }[] = [
  {
    title: "Open VocalIQ in a normal browser",
    body: (
      <>
        Use <strong>Chrome, Edge or Safari</strong> on a laptop or phone. If you opened the link inside WhatsApp, Instagram, Facebook or another app, tap the menu and choose <em>Open in browser</em> — in-app browsers often block the microphone and camera.
      </>
    ),
  },
  {
    title: "Allow the microphone (and camera)",
    body: (
      <>
        When you press a <em>Start</em> button, your browser asks for permission — choose <strong>Allow</strong>. If you pressed Block by mistake, tap the lock icon next to the address and switch the microphone or camera back on, then reload. A red bar at the top shows whenever a device is on.
      </>
    ),
  },
  {
    title: "Check your setup in 30 seconds",
    body: <>Run the device check. It tests each step — permission, sound arriving, pitch detected, camera picture, face tracked — and tells you exactly what to fix.</>,
    link: { href: "/check", label: "Run the device check" },
  },
  {
    title: "Try live pitch",
    body: (
      <>
        Go to <strong>Practice Studio</strong>, press <strong>Start listening</strong> and sing a steady “ahh”. The big letter is the note you&apos;re singing, the needle shows if you&apos;re sharp or flat, and the line draws your pitch. Under it a hint says <em>“Hearing you”</em> — if it says it can&apos;t hear you, move closer.
      </>
    ),
    link: { href: "/studio", label: "Open the Practice Studio" },
  },
  {
    title: "Do a measured exercise",
    body: (
      <>
        Pick <strong>Pitch matching</strong>, <strong>Sustained note</strong> or <strong>Range glide</strong>. Press the button, sing, then stop (or just stop singing — it stops by itself). Your <strong>result appears below</strong> with numbers, what they mean, and a confidence level. Press <em>Save result</em> to keep it.
      </>
    ),
  },
  {
    title: "Take the guided assessment",
    body: <>About 15–20 minutes of short steps. At the end you get your vocal profile — strengths, focus areas and your range — and a daily routine built from it.</>,
    link: { href: "/assessment/run", label: "Start the assessment" },
  },
  {
    title: "Practise every day",
    body: <>Open <strong>My Routine</strong>. Each exercise explains what to do and why; start its timer and tick it off. On days your voice feels tired, switch on the gentle routine.</>,
    link: { href: "/routine", label: "See today's routine" },
  },
  {
    title: "Optional: camera exercise",
    body: <>In the Practice Studio, open <strong>Vowel shapes &amp; posture</strong>. Sit an arm&apos;s length away with light in front of you and your shoulders in view, rest for 3 seconds, then sing AH, EE, OO, EH, OH when shown.</>,
    link: { href: "/studio/visual", label: "Open the camera exercise" },
  },
  {
    title: "Track your progress",
    body: <>The <strong>Progress</strong> page shows your practice, trends and a comparison between assessments. For fair comparisons, use the same microphone and a quiet room.</>,
  },
];

export default function GuidePage() {
  return (
    <div>
      <PageHeader eyebrow="Help" title={<>How to use VocalIQ</>}>
        Nine short steps. Most people are singing with live feedback within two minutes.
      </PageHeader>
      <ol className="flex flex-col gap-3">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <Card className="flex gap-5">
              <span className="font-display text-4xl leading-none text-brass tabular">{i + 1}</span>
              <div className="min-w-0">
                <h2 className="mb-1.5 font-display text-2xl text-paper">{s.title}</h2>
                <p className="text-[15px] leading-relaxed text-paper-dim">{s.body}</p>
                {s.link && (
                  <Link href={s.link.href} className="mt-3 inline-block text-sm text-brass hover:underline">
                    {s.link.label} →
                  </Link>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ol>
      <Card className="mt-8">
        <h2 className="mb-2 font-display text-2xl">Tips for accurate results</h2>
        <ul className="space-y-1.5 text-[15px] text-paper-dim">
          <li>· A quiet room makes every measurement more reliable.</li>
          <li>· Headphones stop reference notes and the drone being heard as your voice.</li>
          <li>· Keep the phone or laptop at the same distance each time.</li>
          <li>· Sing comfortably. Never push for high or low notes, and stop if anything hurts.</li>
          <li>
            · Curious how it works? <Link href="/science" className="text-brass hover:underline">See the science and evidence behind each measurement</Link>.
          </li>
        </ul>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/check">Run the device check</ButtonLink>
          <ButtonLink href="/studio" variant="secondary">
            Start singing
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
