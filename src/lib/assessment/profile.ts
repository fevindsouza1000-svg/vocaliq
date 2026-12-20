/**
 * Vocal profile: combines one assessment's measurements into a structured,
 * evidence-based summary. Rules are explicit and conservative:
 *  - every item has a confidence level, or `value: null` with the reason;
 *  - no voice classification (tenor, soprano…) is ever produced;
 *  - observed range and comfortable range (tessitura) are kept separate;
 *  - strengths and focus areas carry the measured evidence and a priority
 *    used by the routine generator.
 */
import type { ConfidenceLevel } from "@/lib/analysis/confidence";
import type { ToneMetrics } from "@/lib/analysis/tone";
import type { VibratoMetrics } from "@/lib/analysis/vibrato";
import type { Goal } from "@/lib/profile/types";
import { midiToName } from "@/lib/audio/notes";
import { mean } from "@/lib/analysis/stats";
import type { AssessmentRecord } from "./types";

export interface ProfileItem<T> {
  value: T | null;
  confidence: ConfidenceLevel;
  /** What the value is based on, or why it's missing. */
  evidence: string;
}

export type FocusArea =
  | "pitch-accuracy"
  | "pitch-stability"
  | "breath"
  | "range"
  | "tone-clarity"
  | "vibrato"
  | "intonation"
  | "agility"
  | "register"
  | "articulation"
  | "posture";

export interface Finding {
  area: FocusArea;
  text: string;
  /** 0..1 — higher = more important to practise. Strengths use 0. */
  priority: number;
}

export interface VocalProfile {
  generatedAt: string;
  observedRange: ProfileItem<{ lowMidi: number; highMidi: number }>;
  comfortableRange: ProfileItem<{ lowMidi: number; highMidi: number; notesMeasured: number }>;
  speakingPitch: ProfileItem<{ midi: number; lowMidi: number; highMidi: number }>;
  pitchAccuracy: ProfileItem<{ meanAbsCents: number; tendency: "sharp" | "flat" | "none"; withinTolPct: number }>;
  pitchStability: ProfileItem<{ cents: number }>;
  vibrato: ProfileItem<VibratoMetrics>;
  tone: ProfileItem<ToneMetrics>;
  breath: ProfileItem<{ phonationSec: number; levelSdDb: number | null }>;
  intonation: ProfileItem<{ medianAbsDeviationCents: number; withinNoteSdCents: number; heldNotes: number }>;
  agility: ProfileItem<{ hitRate: number; meanAbsCents: number | null; patternId: string }>;
  registerTransitions: ProfileItem<never>;
  /** Visible technique from the optional camera step. */
  visibleTechnique: ProfileItem<{ observations: { area: "articulation" | "posture"; tone: "good" | "ok" | "focus"; text: string }[]; trackingQuality: number }>;
  strengths: Finding[];
  focusAreas: Finding[];
}

const missing = <T,>(evidence: string): ProfileItem<T> => ({ value: null, confidence: "insufficient", evidence });

export const GOAL_AREAS: Partial<Record<Goal, FocusArea[]>> = {
  "pitch-accuracy": ["pitch-accuracy", "intonation"],
  range: ["range"],
  "breath-control": ["breath"],
  tone: ["tone-clarity"],
  agility: ["agility"],
  vibrato: ["vibrato"],
  "register-transitions": ["register", "range"],
  riyaz: ["pitch-stability", "intonation"],
};

/** Comfortable notes: accurate, steady and sustained in the across-range holds and pitch matching. */
export function comfortableNotes(a: AssessmentRecord): { comfortable: number[]; measured: number } {
  const comfortable = new Set<number>();
  const measured = new Set<number>();
  for (const n of a.notes) {
    const m = n.metrics;
    if (m.targetMidi === null) continue;
    measured.add(m.targetMidi);
    const accurate = m.meanOffsetCents !== null && Math.abs(m.meanOffsetCents) <= 30 && m.octaveOffset === 0;
    const steady = m.stabilityCents <= 15;
    const sustained = m.phonationSec >= 2.5;
    const clear = !n.tone || n.tone.hnrDb >= 12;
    if (accurate && steady && sustained && clear) comfortable.add(m.targetMidi);
  }
  for (const t of a.match?.trials ?? []) {
    if (!t.scored) continue;
    measured.add(t.targetMidi);
    if (t.settled && t.octaveOffset === 0 && (t.meanAbsCents ?? 99) <= 30) comfortable.add(t.targetMidi);
  }
  return { comfortable: [...comfortable].sort((x, y) => x - y), measured: measured.size };
}

export function buildProfile(a: AssessmentRecord, goals: Goal[] = []): VocalProfile {
  const strengths: Finding[] = [];
  const focus: Finding[] = [];
  const boost = (area: FocusArea) => (goals.some((g) => GOAL_AREAS[g]?.includes(area)) ? 0.15 : 0);
  const conf = (c: ConfidenceLevel) => (c === "low" ? 0.7 : 1);
  const qualify = (text: string, c: ConfidenceLevel) => (c === "low" ? `${text} (Low confidence — noisy room or limited data.)` : text);
  const addFocus = (area: FocusArea, p: number, text: string, c: ConfidenceLevel) => focus.push({ area, priority: Math.min(1, (p + boost(area)) * conf(c)), text: qualify(text, c) });
  const addStrength = (area: FocusArea, text: string, c: ConfidenceLevel = "high") => strengths.push({ area, priority: 0, text: qualify(text, c) });

  // Range
  let observedRange: VocalProfile["observedRange"] = missing("Range glide not completed.");
  if (a.range) {
    let lo = a.range.metrics.lowMidi;
    let hi = a.range.metrics.highMidi;
    // Clearly sung held notes elsewhere can extend the observed range.
    for (const n of a.notes) {
      const m = Math.log2(n.metrics.meanFreq / a.a4) * 12 + 69;
      lo = Math.min(lo, m);
      hi = Math.max(hi, m);
    }
    observedRange = { value: { lowMidi: lo, highMidi: hi }, confidence: a.range.confidence.level, evidence: `Lowest and highest pitches reached in the range glide${a.notes.length ? " and held notes" : ""}, in one session.` };
  }

  const { comfortable, measured } = comfortableNotes(a);
  let comfortableRange: VocalProfile["comfortableRange"] = missing(
    measured === 0 ? "Held notes across the range and pitch matching are needed." : `Only ${comfortable.length} of ${measured} measured notes met the comfort criteria (accurate within 30¢, steady, sustained).`,
  );
  if (comfortable.length >= 2) {
    const lowMidi = comfortable[0];
    const highMidi = comfortable[comfortable.length - 1];
    comfortableRange = {
      value: { lowMidi, highMidi, notesMeasured: measured },
      confidence: comfortable.length >= 4 ? "medium" : "low",
      evidence: `${comfortable.length} of ${measured} measured notes were sung accurately, steadily and sustained. One session only — this will firm up with more data.`,
    };
    const span = highMidi - lowMidi;
    if (span < 7) addFocus("range", 0.45, `Your comfortable notes so far span ${midiToName(lowMidi)}–${midiToName(highMidi)}. Gentle work at the edges can widen this.`, comfortableRange.confidence);
  }

  // Speaking pitch
  const speakingPitch: VocalProfile["speakingPitch"] = a.speech
    ? { value: { midi: a.speech.metrics.medianMidi, lowMidi: a.speech.metrics.lowMidi, highMidi: a.speech.metrics.highMidi }, confidence: a.speech.confidence.level, evidence: "Median pitch while reading the passage aloud." }
    : missing("Speaking sample not completed.");

  // Pitch accuracy
  let pitchAccuracy: VocalProfile["pitchAccuracy"] = missing("Pitch matching not completed.");
  if (a.match) {
    const s = a.match.summary;
    const c = a.match.confidence.level;
    pitchAccuracy = { value: { meanAbsCents: s.meanAbsCents, tendency: s.tendency, withinTolPct: s.withinTolPct }, confidence: c, evidence: `${s.scored} matched notes; average error after settling.` };
    const tend = s.tendency !== "none" ? ` You tended to sing ${s.tendency}.` : "";
    // Thresholds: >50¢ mean error = research criterion for inaccurate singing (Demorest & Pfordresher 2015);
    // ~20–40¢ = lay listeners' tolerance (Larrouy-Maestri et al.).
    if (s.meanAbsCents > 50) addFocus("pitch-accuracy", 0.9, `Pitch matching averaged ${s.meanAbsCents.toFixed(0)}¢ from the target.${tend}`, c);
    else if (s.meanAbsCents > 25) addFocus("pitch-accuracy", 0.6, `Pitch matching averaged ${s.meanAbsCents.toFixed(0)}¢ from the target — close, with room to refine.${tend}`, c);
    else if (s.meanAbsCents <= 15) addStrength("pitch-accuracy", `Accurate pitch matching (${s.meanAbsCents.toFixed(0)}¢ average error).`, c);
    else if (s.tendency !== "none") addFocus("pitch-accuracy", 0.35, `Accurate overall, but you tended to sing ${s.tendency}.`, c);
  }

  // Stability (vowel + held notes)
  const holds = [a.vowel, ...a.notes].filter((x): x is NonNullable<typeof x> => !!x);
  let pitchStability: VocalProfile["pitchStability"] = missing("No sustained notes completed.");
  if (holds.length) {
    const cents = mean(holds.map((h) => h.metrics.stabilityCents));
    const c = worst(holds.map((h) => h.confidence.level));
    pitchStability = { value: { cents }, confidence: c, evidence: `Average slow pitch wander over ${holds.length} held note${holds.length > 1 ? "s" : ""}.` };
    if (cents > 25) addFocus("pitch-stability", 0.8, `Held notes wandered by about ±${cents.toFixed(0)}¢.`, c);
    else if (cents > 12) addFocus("pitch-stability", 0.5, `Held notes wandered by about ±${cents.toFixed(0)}¢ — steadier holds will help everything else.`, c);
    else if (cents <= 8) addStrength("pitch-stability", `Very steady held notes (±${cents.toFixed(0)}¢).`, c);
  }

  // Vibrato (from the comfortable vowel)
  let vibrato: VocalProfile["vibrato"] = missing("Sustained vowel not completed.");
  if (a.vowel) {
    const v = a.vowel.metrics.vibrato;
    vibrato = { value: v, confidence: a.vowel.confidence.level, evidence: v.detected ? `${v.cycles} vibrato cycles on your comfortable vowel.` : "No regular vibrato on your comfortable vowel." };
    if (v.detected && v.regularity !== null && v.regularity < 0.15) addStrength("vibrato", `Regular vibrato (${v.rateHz!.toFixed(1)} Hz, ±${v.extentCents!.toFixed(0)}¢).`, a.vowel.confidence.level);
    else if (!v.detected && goals.includes("vibrato")) addFocus("vibrato", 0.3, "No regular vibrato yet — it usually appears once breath and freedom are in place.", a.vowel.confidence.level);
  }

  // Tone
  let tone: VocalProfile["tone"] = missing("Sustained vowel not completed.");
  if (a.vowel?.tone) {
    const t = a.vowel.tone;
    tone = { value: t, confidence: cap(a.vowel.confidence.level, "medium"), evidence: "Acoustic indicators from your comfortable vowel. Microphone-dependent; confidence capped at medium." };
    if (t.hnrDb < 12) addFocus("tone-clarity", 0.55, `Noticeable breath or noise in the tone (harmonicity ${t.hnrDb.toFixed(0)} dB).`, tone.confidence);
    else if (t.hnrDb >= 20) addStrength("tone-clarity", `Clear tone (harmonicity ${t.hnrDb.toFixed(0)} dB).`, tone.confidence);
  }

  // Breath indicators
  let breath: VocalProfile["breath"] = missing("Sustained vowel not completed.");
  if (a.vowel) {
    const p = a.vowel.metrics.phonationSec;
    const sd = a.vowel.tone?.levelSdDb ?? null;
    const c = a.vowel.confidence.level;
    breath = { value: { phonationSec: p, levelSdDb: sd }, confidence: c, evidence: "Indicators only: how long and how evenly you held a comfortable note. Breath support itself can't be measured from audio." };
    // Context: healthy adults typically reach ~15–20 s at maximum (Goy et al. 2013); comfortable holds are shorter.
    if (p < 8) addFocus("breath", 0.6, `Your comfortable hold lasted ${p.toFixed(1)} s (healthy adults typically reach 15–20 s at maximum).`, c);
    else if (p < 12) addFocus("breath", 0.35, `Your comfortable hold lasted ${p.toFixed(1)} s.`, c);
    else if (p >= 15) addStrength("breath", `Long, comfortable hold (${p.toFixed(1)} s) — in the typical healthy-adult range.`, c);
    if (sd !== null && sd > 3) addFocus("breath", 0.35, `Loudness varied by ±${sd.toFixed(1)} dB through the hold.`, c);
  }

  // Intonation in song
  let intonation: VocalProfile["intonation"] = missing("Song sample not completed.");
  if (a.song) {
    const s = a.song.metrics;
    const c = a.song.confidence.level;
    intonation = {
      value: { medianAbsDeviationCents: s.medianAbsDeviationCents, withinNoteSdCents: s.withinNoteSdCents, heldNotes: s.heldNotes },
      confidence: c,
      evidence: `${s.heldNotes} held notes in your song, compared with the nearest note${a.notation === "sargam" && a.saMidi !== null ? " relative to your Sa" : ""}. Expressive bends are legitimate and count as deviation here.`,
    };
    if (s.medianAbsDeviationCents > 30) addFocus("intonation", 0.7, `Held notes in your song sat ${s.medianAbsDeviationCents.toFixed(0)}¢ from the nearest note on average.`, c);
    else if (s.medianAbsDeviationCents > 15) addFocus("intonation", 0.4, `Held notes in your song sat ${s.medianAbsDeviationCents.toFixed(0)}¢ from the nearest note on average.`, c);
    else if (s.medianAbsDeviationCents <= 12) addStrength("intonation", `Well-centred held notes in your song (${s.medianAbsDeviationCents.toFixed(0)}¢).`, c);
  }

  // Visible technique (camera, optional)
  let visibleTechnique: VocalProfile["visibleTechnique"] = missing(a.skipped.includes("visual") ? "Camera step skipped — microphone-only assessment." : "Camera step not completed.");
  if (a.visual && a.visual.confidence !== "insufficient") {
    const v = a.visual;
    visibleTechnique = { value: { observations: v.observations, trackingQuality: v.trackingQuality }, confidence: v.confidence, evidence: `Visible movement during five sung vowels (face tracked in ${Math.round(v.trackingQuality * 100)}% of frames). The camera can't see inside the mouth or throat.` };
    for (const o of v.observations) {
      if (o.tone === "focus") addFocus(o.area, o.area === "articulation" ? 0.4 : 0.35, o.text, v.confidence);
      else if (o.tone === "good") addStrength(o.area, o.text, v.confidence);
    }
  } else if (a.visual) {
    visibleTechnique = missing("The face wasn't tracked reliably enough to report visible technique. Try better front lighting.");
  }

  let agility: VocalProfile["agility"] = missing(a.skipped.includes("agility") ? "Agility step skipped." : "Agility pattern not completed.");
  if (a.agility && a.agility.confidence.level !== "insufficient") {
    const m = a.agility.metrics;
    const c = a.agility.confidence.level;
    agility = { value: { hitRate: m.hitRate, meanAbsCents: m.meanAbsCents, patternId: a.agility.patternId }, confidence: c, evidence: `${m.hits} of ${m.total} notes of a fast five-note run sung within half a semitone.` };
    if (m.hitRate < 0.6) addFocus("agility", 0.55, `In the fast run you hit ${m.hits} of ${m.total} notes.`, c);
    else if (m.hitRate < 0.85) addFocus("agility", 0.35, `In the fast run you hit ${m.hits} of ${m.total} notes — some notes blurred.`, c);
    else if (m.meanAbsCents !== null && m.meanAbsCents <= 30) addStrength("agility", `Clean fast run (${m.hits}/${m.total} notes, ±${m.meanAbsCents.toFixed(0)}¢).`, c);
  } else if (goals.includes("agility")) addFocus("agility", 0.3, "Agility wasn't measured in this assessment; your routine includes agility practice because it's one of your goals.", "low");

  return {
    generatedAt: new Date().toISOString(),
    observedRange,
    comfortableRange,
    speakingPitch,
    pitchAccuracy,
    pitchStability,
    vibrato,
    tone,
    breath,
    intonation,
    agility,
    registerTransitions: missing("Register-transition detection needs further research; it isn't measured yet."),
    visibleTechnique,
    strengths: mergeStrengths(strengths),
    focusAreas: mergeFocus(focus),
  };
}

/** One strength entry per area. */
function mergeStrengths(list: Finding[]): Finding[] {
  const by = new Map<FocusArea, Finding>();
  for (const f of list) {
    const cur = by.get(f.area);
    by.set(f.area, cur ? { ...cur, text: `${cur.text} ${f.text}` } : f);
  }
  return [...by.values()];
}

/** One entry per area, keeping the highest priority and joining the evidence. */
function mergeFocus(list: Finding[]): Finding[] {
  const by = new Map<FocusArea, Finding>();
  for (const f of list) {
    const cur = by.get(f.area);
    if (!cur) by.set(f.area, { ...f });
    else by.set(f.area, { area: f.area, priority: Math.max(cur.priority, f.priority), text: `${cur.text} ${f.text}` });
  }
  return [...by.values()].sort((a, b) => b.priority - a.priority);
}

const ORDER: ConfidenceLevel[] = ["insufficient", "low", "medium", "high"];
function worst(levels: ConfidenceLevel[]): ConfidenceLevel {
  return levels.reduce((w, l) => (ORDER.indexOf(l) < ORDER.indexOf(w) ? l : w), "high" as ConfidenceLevel);
}
function cap(l: ConfidenceLevel, max: ConfidenceLevel): ConfidenceLevel {
  return ORDER.indexOf(l) > ORDER.indexOf(max) ? max : l;
}
