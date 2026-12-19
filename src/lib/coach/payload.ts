/** Builds the coach request from local data. Pure; contains no personal identifiers. */
import type { AssessmentRecord } from "@/lib/assessment/types";
import type { ProfileItem, VocalProfile } from "@/lib/assessment/profile";
import type { UserProfile } from "@/lib/profile/types";
import { GOAL_OPTIONS, STYLE_OPTIONS, labelFor } from "@/lib/profile/types";
import type { Routine } from "@/lib/routine/generate";
import { REST_ID, pathwayFor } from "@/lib/routine/generate";
import { findExercise } from "@/lib/routine/library";
import { midiToName } from "@/lib/audio/notes";
import type { CoachInput } from "./schema";

function item<T>(name: string, it: ProfileItem<T>, fmt: (v: T) => string): CoachInput["measurements"][number] {
  return { name, value: it.value === null ? null : fmt(it.value), confidence: it.confidence, evidence: it.evidence.slice(0, 300) };
}

export function buildCoachInput(user: UserProfile, a: AssessmentRecord, routine: Routine | null): CoachInput {
  const p = a.profile as VocalProfile;
  const n = (m: number) => midiToName(Math.round(m));
  return {
    singer: {
      experience: user.experience,
      styles: user.styles.map((s) => labelFor(STYLE_OPTIONS, s)),
      goals: user.goals.map((g) => labelFor(GOAL_OPTIONS, g)),
      dailyMinutes: user.dailyMinutes,
      pathway: pathwayFor(user.styles),
    },
    measurements: [
      item("Observed range", p.observedRange, (v) => `${n(v.lowMidi)}–${n(v.highMidi)}`),
      item("Comfortable range (estimate)", p.comfortableRange, (v) => `${n(v.lowMidi)}–${n(v.highMidi)} from ${v.notesMeasured} measured notes`),
      item("Speaking pitch", p.speakingPitch, (v) => n(v.midi)),
      item("Pitch accuracy", p.pitchAccuracy, (v) => `${v.meanAbsCents.toFixed(0)} cents average error, ${v.withinTolPct.toFixed(0)}% within ±25 cents, tendency: ${v.tendency}`),
      item("Pitch stability", p.pitchStability, (v) => `±${v.cents.toFixed(0)} cents slow wander on held notes`),
      item("Vibrato", p.vibrato, (v) => (v.detected ? `${v.rateHz!.toFixed(1)} Hz, ±${v.extentCents!.toFixed(0)} cents` : "none detected (straight tone)")),
      item("Tone indicators", p.tone, (v) => `harmonicity ${v.hnrDb.toFixed(0)} dB, H1–H2 ${v.h1h2Db.toFixed(1)} dB`),
      item("Breath indicators", p.breath, (v) => `${v.phonationSec.toFixed(1)} s comfortable hold${v.levelSdDb !== null ? `, loudness ±${v.levelSdDb.toFixed(1)} dB` : ""}`),
      item("Intonation in song", p.intonation, (v) => `held notes ${v.medianAbsDeviationCents.toFixed(0)} cents from nearest note, ±${v.withinNoteSdCents.toFixed(0)} cents within notes`),
      item("Agility", p.agility, () => ""),
      item("Register transitions", p.registerTransitions, () => ""),
      ...(p.visibleTechnique ? [item("Visible technique (camera)", p.visibleTechnique, (v) => v.observations.map((o) => o.text).join(" ").slice(0, 200))] : []),
    ],
    strengths: p.strengths.map((s) => ({ area: s.area, text: s.text.slice(0, 400) })),
    focusAreas: p.focusAreas.map((f) => ({ area: f.area, priority: Math.round(f.priority * 100) / 100, text: f.text.slice(0, 400) })),
    routine: (routine?.items ?? []).map((it) => ({ title: it.exerciseId === REST_ID ? "Rest" : (findExercise(it.exerciseId)?.title ?? it.exerciseId), minutes: it.minutes, block: String(it.block) })),
    conditions: { noiseClass: a.noiseClass, stepsSkipped: a.skipped.length },
  };
}
