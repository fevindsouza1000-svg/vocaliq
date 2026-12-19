import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/primitives";
import { RoutineView } from "@/components/routine/RoutineView";
import { LIBRARY } from "@/lib/routine/library";

export const metadata: Metadata = { title: "My Routine" };

const PATHWAYS = [
  ["Beginner", "Understanding pitch · matching notes · basic breathing · vowels · gentle warm-ups"],
  ["Intermediate", "Register transitions · stability · sustained notes · vibrato · agility · resonance"],
  ["Advanced", "Dynamic control (messa di voce) · complex runs · register coordination · performance phrasing"],
  ["Hindustani", "Sa identification · drone · sargam · aroha/avaroha · alankar · meend · gamak · sustained swara"],
  ["Western", "Scales · arpeggios · intervals · chest/head coordination · vowel modification · melisma"],
];

export default function RoutinePage() {
  return (
    <div>
      <PageHeader eyebrow="My Routine" title={<>Practice built <span className="italic text-paper-dim">from your voice.</span></>} />
      <RoutineView />
      <section className="mt-12">
        <h2 className="mb-1 font-display text-2xl">Training pathways</h2>
        <p className="mb-4 text-sm text-paper-mute">Your routine draws from {LIBRARY.length} exercises, chosen for your level and style.</p>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {PATHWAYS.map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-ink-700/70 p-5">
              <h3 className="font-display text-xl text-paper-dim">{t}</h3>
              <p className="mt-1 text-sm text-paper-mute">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
