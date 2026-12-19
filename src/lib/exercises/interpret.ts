/**
 * Rule-based, plain-language interpretation of measured metrics.
 * Thresholds are explicit and conservative; wording describes what was
 * measured and never diagnoses. The Phase 4 AI coach builds on these
 * structured observations rather than replacing them.
 */
import type { MatchSummary } from "@/lib/analysis/match";
import type { SustainMetrics } from "@/lib/analysis/sustain";
import type { RangeMetrics } from "@/lib/analysis/range";
import { midiToName } from "@/lib/audio/notes";

export type Tone = "good" | "ok" | "focus";

export interface Observation {
  tone: Tone;
  text: string;
}

export function interpretMatch(s: MatchSummary): Observation[] {
  const out: Observation[] = [];
  const a = s.meanAbsCents;
  if (a <= 10) out.push({ tone: "good", text: `Very accurate: on average within ${a.toFixed(0)} cents of the target once you settled.` });
  else if (a <= 20) out.push({ tone: "good", text: `Accurate: an average of ${a.toFixed(0)} cents from the target. Most listeners hear this as in tune.` });
  else if (a <= 35) out.push({ tone: "ok", text: `Close: an average of ${a.toFixed(0)} cents from the target. Refining this will make your singing sound noticeably more in tune.` });
  else out.push({ tone: "focus", text: `Often off target: an average of ${a.toFixed(0)} cents away. Pitch matching is a good daily focus — it improves quickly with practice.` });

  if (s.tendency === "flat") out.push({ tone: "focus", text: `You tended to sing flat (average ${s.meanSignedCents.toFixed(0)}¢). Think of the note as slightly higher and keep the airflow steady.` });
  if (s.tendency === "sharp") out.push({ tone: "focus", text: `You tended to sing sharp (average +${s.meanSignedCents.toFixed(0)}¢). Try a slightly softer, more relaxed onset.` });

  const settled = s.settledTrials ?? s.scored;
  if (settled < s.scored / 2) {
    out.push({ tone: "focus", text: `On ${s.scored - settled} of ${s.scored} notes your pitch never settled within 50 cents of the target. Listen to the whole reference and hum it quietly before singing.` });
  } else if (s.medianSettleSec !== null) {
    if (s.medianSettleSec <= 0.3) out.push({ tone: "good", text: `You landed on notes quickly after starting to sing (median ${s.medianSettleSec.toFixed(2)} s).` });
    else if (s.medianSettleSec > 0.6) out.push({ tone: "ok", text: `You often slid into notes (median ${s.medianSettleSec.toFixed(2)} s to settle). Hear the note in your head before you start.` });
  }
  if (s.octaveTrials > 0) out.push({ tone: "ok", text: `${s.octaveTrials} note${s.octaveTrials > 1 ? "s were" : " was"} sung in a different octave from the reference. That's musically correct and was scored as such.` });
  if (s.scored < s.trials) out.push({ tone: "ok", text: `${s.trials - s.scored} of ${s.trials} notes had too little clear pitch to score.` });
  return out;
}

export function interpretSustain(m: SustainMetrics): Observation[] {
  const out: Observation[] = [];
  out.push({
    tone: m.phonationSec >= 12 ? "good" : m.phonationSec >= 6 ? "ok" : "focus",
    text: `You held the note for ${m.phonationSec.toFixed(1)} s. Phonation length is only an indicator of breath management; it also depends on pitch, volume and how full a breath you took.`,
  });
  if (m.stabilityCents <= 5) out.push({ tone: "good", text: `Very steady pitch: slow wander of only ±${m.stabilityCents.toFixed(0)}¢ around your line.` });
  else if (m.stabilityCents <= 12) out.push({ tone: "good", text: `Steady pitch, with slow wander of ±${m.stabilityCents.toFixed(0)}¢.` });
  else if (m.stabilityCents <= 25) out.push({ tone: "ok", text: `Some pitch wander (±${m.stabilityCents.toFixed(0)}¢). Aim for an even airflow and a relaxed jaw.` });
  else out.push({ tone: "focus", text: `Noticeable pitch wander (±${m.stabilityCents.toFixed(0)}¢). Short, gentle holds at a comfortable volume will build stability.` });

  if (m.driftCentsPerSec <= -4) out.push({ tone: "focus", text: `Pitch sagged over the hold (${m.driftCentsPerSec.toFixed(1)}¢ per second), which often happens as air runs low. Try stopping a little earlier.` });
  else if (m.driftCentsPerSec >= 4) out.push({ tone: "ok", text: `Pitch rose over the hold (+${m.driftCentsPerSec.toFixed(1)}¢ per second), which can come from increasing pressure.` });

  const v = m.vibrato;
  if (v.detected && v.rateHz && v.extentCents) {
    const rate = v.rateHz < 4.5 ? "slow" : v.rateHz > 7.5 ? "fast" : "moderate";
    const regular = v.regularity !== null && v.regularity < 0.15 ? "regular" : "somewhat irregular";
    out.push({ tone: "ok", text: `Vibrato: ${v.rateHz.toFixed(1)} Hz (${rate}), ±${v.extentCents.toFixed(0)}¢, ${regular}. Many trained voices sit around 5–7 Hz; what suits you depends on style.` });
  } else {
    out.push({ tone: "ok", text: "No regular vibrato was detected — a straight tone. That's a valid stylistic choice in many genres." });
  }

  if (m.meanOffsetCents !== null) {
    const o = m.meanOffsetCents;
    const where = Math.abs(o) <= 10 ? "right on" : o > 0 ? `${o.toFixed(0)}¢ sharp of` : `${Math.abs(o).toFixed(0)}¢ flat of`;
    out.push({ tone: Math.abs(o) <= 15 ? "good" : Math.abs(o) <= 30 ? "ok" : "focus", text: `On average you were ${where} the target${m.octaveOffset ? ` (one or more octaves ${m.octaveOffset > 0 ? "above" : "below"})` : ""}.` });
  }
  return out;
}

export function interpretRange(r: RangeMetrics): Observation[] {
  return [
    {
      tone: "ok",
      text: `In this take we observed pitches from ${midiToName(r.lowMidi)} to ${midiToName(r.highMidi)} — about ${Math.round(r.spanSemitones)} semitones (${(r.spanSemitones / 12).toFixed(1)} octaves).`,
    },
    {
      tone: "ok",
      text: "This is the range you reached, not your comfortable singing range, and it isn't a voice type. Comfortable range comes from accuracy and ease across several exercises.",
    },
  ];
}
