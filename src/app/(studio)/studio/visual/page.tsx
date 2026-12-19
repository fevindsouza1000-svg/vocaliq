import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Eyebrow } from "@/components/ui/primitives";
import { VisualExercise } from "@/components/camera/VisualExercise";
import { SAFETY_NOTE } from "@/lib/exercises/catalog";

export const metadata: Metadata = { title: "Vowel shapes & posture" };

export default function VisualPage() {
  return (
    <div>
      <Link href="/studio" className="mb-6 inline-flex items-center gap-1.5 text-sm text-paper-mute hover:text-paper">
        <ArrowLeft size={14} /> Practice Studio
      </Link>
      <header className="mb-8">
        <Eyebrow className="mb-3">Camera exercise · about 1 min</Eyebrow>
        <h1 className="font-display text-4xl leading-[1.05] sm:text-5xl">Vowel shapes &amp; posture</h1>
        <p className="mt-3 max-w-2xl text-[15px] text-paper-dim">
          Rest for three seconds, then sing AH, EE, OO, EH and OH for three seconds each on any comfortable note. We compare your visible mouth shapes, jaw movement, head steadiness and shoulders with your relaxed position. Sit about an arm&apos;s length from the camera with light in front of you, shoulders in view.
        </p>
      </header>
      <VisualExercise />
      <p className="mt-6 text-xs text-paper-mute">{SAFETY_NOTE} To add these observations to your vocal profile, include the camera step in the guided assessment.</p>
    </div>
  );
}
