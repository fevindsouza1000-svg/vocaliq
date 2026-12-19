"use client";
import { useProfile } from "@/hooks/useStore";
import { DEFAULT_A4, midiToFreq, midiToName, swaraFor } from "@/lib/audio/notes";

/** Notation helpers following the user's profile (Western, or sargam relative to their Sa). */
export function useNotation() {
  const profile = useProfile();
  const a4 = profile?.a4 ?? DEFAULT_A4;
  const saMidi = profile?.saMidi ?? null;
  const sargam = profile?.notation === "sargam" && saMidi !== null;
  const label = (midi: number): string => {
    const west = midiToName(midi);
    if (!sargam) return west;
    const s = swaraFor(midiToFreq(midi, a4), midiToFreq(saMidi!, a4));
    const v = s.variant === "shuddha" ? "" : s.variant === "komal" ? " (komal)" : " (tivra)";
    return `${s.name}${v} · ${s.saptak} · ${west}`;
  };
  const short = (midi: number): string => {
    if (!sargam) return midiToName(midi);
    return swaraFor(midiToFreq(Math.round(midi), a4), midiToFreq(saMidi!, a4)).name;
  };
  return { profile, a4, saMidi, sargam, label, short };
}
