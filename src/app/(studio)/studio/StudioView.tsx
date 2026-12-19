"use client";
import { useState } from "react";
import { useProfile, updateProfile } from "@/hooks/useStore";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader, cx } from "@/components/ui/primitives";
import { EXERCISES, EXERCISE_ORDER } from "@/lib/exercises/catalog";
import { LiveTuner } from "@/components/studio/LiveTuner";
import { DronePanel } from "@/components/studio/DronePanel";
import { DEFAULT_A4 } from "@/lib/audio/notes";
import type { Notation } from "@/lib/profile/types";

export function StudioView() {
  const profile = useProfile();
  // Local overrides used when there is no profile yet (try-before-onboarding).
  const [localSa, setLocalSa] = useState<number | null>(null);
  const [localNotation, setLocalNotation] = useState<Notation | null>(null);

  const a4 = profile?.a4 ?? DEFAULT_A4;
  const saMidi = profile?.saMidi ?? localSa;
  const notation = localNotation ?? profile?.notation ?? "western";

  function setSa(m: number) {
    setLocalSa(m);
    if (profile) updateProfile({ saMidi: m });
  }
  function setNotation(n: Notation) {
    setLocalNotation(n);
    if (profile) updateProfile({ notation: n });
  }

  return (
    <div>
      <PageHeader eyebrow="Practice Studio" title={<>Sing, <span className="italic text-paper-dim">and see it.</span></>}>
        Measured exercises save results you can track over time. Below them, free practice with live pitch, reference notes and a drone for your Sa. Everything runs in your browser.
      </PageHeader>

      <div className="mb-5 flex items-center gap-3">
        <span className="text-xs uppercase tracking-[0.16em] text-paper-mute">Notation</span>
        <div className="inline-flex rounded-full border border-ink-600 p-0.5" role="radiogroup" aria-label="Notation">
          {(["western", "sargam"] as const).map((n) => (
            <button
              key={n}
              role="radio"
              aria-checked={notation === n}
              onClick={() => setNotation(n)}
              className={cx("h-8 rounded-full px-4 text-sm capitalize", notation === n ? "bg-ink-700 text-paper" : "text-paper-mute hover:text-paper")}
            >
              {n === "western" ? "Western" : "Sargam"}
            </button>
          ))}
        </div>
        {notation === "sargam" && saMidi == null && <span className="text-xs text-warn">Choose your Sa below to see swaras.</span>}
      </div>

      <section id="exercises" className="mb-8 scroll-mt-20">
        <div className="grid gap-3 md:grid-cols-3">
          {EXERCISE_ORDER.map((id) => {
            const e = EXERCISES[id];
            return (
              <Link key={id} href={e.href} className="group rounded-2xl border border-ink-700 bg-ink-900/80 p-5 transition-colors hover:border-ink-500">
                <div className="mb-6 flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-[0.16em] text-paper-mute">Measured exercise · {e.minutes} min</span>
                  <ArrowRight size={16} className="text-paper-mute transition-transform group-hover:translate-x-0.5" />
                </div>
                <h3 className="font-display text-2xl text-paper">{e.title}</h3>
                <p className="mt-1 text-sm text-paper-mute">{e.tagline}</p>
                <p className="mt-4 text-xs text-paper-faint">{e.measures.join(" · ")}</p>
              </Link>
            );
          })}
          <Link href="/studio/visual" className="group rounded-2xl border border-ink-700 bg-ink-900/80 p-5 transition-colors hover:border-ink-500 md:col-span-3 md:flex md:items-center md:justify-between md:gap-6">
            <div>
              <span className="text-[11px] uppercase tracking-[0.16em] text-paper-mute">Camera exercise · 1 min · optional</span>
              <h3 className="mt-2 font-display text-2xl text-paper">Vowel shapes &amp; posture</h3>
              <p className="mt-1 text-sm text-paper-mute">Visible mouth opening, lip rounding, jaw drop, head steadiness and shoulders across AH, EE, OO, EH, OH.</p>
            </div>
            <ArrowRight size={16} className="mt-4 shrink-0 text-paper-mute md:mt-0" />
          </Link>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <LiveTuner a4={a4} notation={notation} saMidi={saMidi} />
        <div className="flex flex-col gap-5">
          <DronePanel a4={a4} saMidi={saMidi} onSaChange={setSa} />
        </div>
      </div>
    </div>
  );
}
