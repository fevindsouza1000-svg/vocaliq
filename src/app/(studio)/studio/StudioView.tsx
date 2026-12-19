"use client";
import { useState } from "react";
import { useProfile, updateProfile } from "@/hooks/useStore";
import { PageHeader, Card, CardTitle, cx } from "@/components/ui/primitives";
import { FeatureList } from "@/components/ui/FeatureList";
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
        Live pitch detection runs entirely in your browser. Use the keyboard for reference notes or the drone to practise against your Sa.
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

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <LiveTuner a4={a4} notation={notation} saMidi={saMidi} />
        <div className="flex flex-col gap-5">
          <DronePanel a4={a4} saMidi={saMidi} onSaChange={setSa} />
          <Card>
            <CardTitle>Guided exercises</CardTitle>
            <p className="mb-3 text-sm text-paper-dim">Scored exercises are being built on the live pitch engine.</p>
            <FeatureList ids={["pitchAccuracy", "sustainedNote", "vibrato", "range"]} />
          </Card>
        </div>
      </div>
    </div>
  );
}
