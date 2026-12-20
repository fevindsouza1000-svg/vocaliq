/**
 * Rule-based, plain-language interpretation of measured metrics.
 * Thresholds are explicit and conservative; wording describes what was
 * measured and never diagnoses. The Phase 4 AI coach builds on these
 * structured observations rather than replacing them.
 */
import type { MatchSummary } from "@/lib/analysis/match";
import type { SustainMetrics } from "@/lib/analysis/sustain";
import type { RangeMetrics } from "@/lib/analysis/range";
import { RING_FLOOR_DB, type ToneMetrics } from "@/lib/analysis/tone";
import { midiToName } from "@/lib/audio/notes";
import type { PatternMetrics } from "@/lib/analysis/sequence";

export type Tone = "good" | "ok" | "focus";

export interface Observation {
  tone: Tone;
  text: string;
  /** Evidence registry ids (lib/evidence/sources.ts) that support this statement. */
  sources?: string[];
}

export function interpretMatch(s: MatchSummary): Observation[] {
  const out: Observation[] = [];
  const a = s.meanAbsCents;
  // Bands follow listening research: trained musicians notice ~10¢; lay listeners
  // tolerate ~20–40¢; a mean error above 50¢ is a research criterion for inaccurate singing.
  const P = ["larrouyMaestri", "demorestPfordresher2015"];
  if (a <= 10) out.push({ tone: "good", text: `Very accurate: on average ${a.toFixed(0)} cents from the target once you settled — within the ~10-cent tolerance of trained musicians.`, sources: P });
  else if (a <= 25) out.push({ tone: "good", text: `Accurate: an average of ${a.toFixed(0)} cents from the target — within the range most listeners accept as in tune (roughly 20–40 cents).`, sources: P });
  else if (a <= 50) out.push({ tone: "ok", text: `Close: an average of ${a.toFixed(0)} cents from the target. Trained ears will notice; refining this will make your singing sound more in tune.`, sources: P });
  else out.push({ tone: "focus", text: `Often off target: an average of ${a.toFixed(0)} cents away — above the 50-cent mean error researchers use to identify inaccurate singing. This is common and trainable: it usually reflects matching what you hear to what you sing, not a hearing problem, and real-time visual feedback helps beginners.`, sources: ["demorestPfordresher2015", "pfordresherBrown2007", "wilson2005"] });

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
    tone: m.phonationSec >= 15 ? "good" : m.phonationSec >= 8 ? "ok" : "focus",
    text: `You held the note for ${m.phonationSec.toFixed(1)} s. For reference, healthy adults typically manage about 15–20 s at maximum on a quiet vowel; a comfortable hold is shorter. Hold length is only an indicator of breath management — it also depends on pitch, volume and breath taken — and is most reliable averaged over several tries.`,
    sources: ["goy2013", "speyer2010"],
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
    out.push({ tone: "ok", text: `Vibrato: ${v.rateHz.toFixed(1)} Hz (${rate}), ±${v.extentCents.toFixed(0)}¢, ${regular}. Classical singers typically measure 5–7 Hz with up to about ±1 semitone; what suits you depends on style, and listeners don't always hear vibrato the way it measures.`, sources: ["prame1994", "howes2004"] });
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

export const TONE_CAVEAT =
  "Tone measurements depend on your microphone and room as much as your voice. Compare them only between takes on the same vowel, similar pitch and the same microphone.";

export function interpretTone(t: ToneMetrics): Observation[] {
  const out: Observation[] = [];
  // Harmonicity (HNR) tracks hoarseness/noise in the voice, but absolute values
  // depend on the analysis method, so wording stays relative.
  const H = ["yumoto1982", "boersma1993"];
  if (t.hnrDb >= 20) out.push({ tone: "good", text: `Clear, well-defined tone (harmonicity about ${t.hnrDb.toFixed(0)} dB on VocalIQ's scale).`, sources: H });
  else if (t.hnrDb >= 12) out.push({ tone: "ok", text: `Moderately clear tone (harmonicity about ${t.hnrDb.toFixed(0)} dB) — some breath or noise is mixed in. Room noise and echo also lower this. Compare it with your own earlier takes rather than other people's.`, sources: H });
  else out.push({ tone: "focus", text: `Noticeable breath or noise in the tone (harmonicity about ${t.hnrDb.toFixed(0)} dB). Lower harmonicity is associated with hoarseness in research, but this reading also depends on your microphone and room. If breathiness isn't a style choice, gentle humming or straw phonation can help focus the sound.`, sources: [...H, "titze2006"] });

  const HB = ["hillenbrand1994"];
  if (t.h1h2Db > 10) out.push({ tone: "ok", text: `The first harmonic is much stronger than the second (H1–H2 ${t.h1h2Db.toFixed(0)} dB). This pattern is associated with breathier phonation, but research finds it only a weak predictor of how breathy a voice sounds — and it changes with vowel and pitch.`, sources: HB });
  else if (t.h1h2Db < 0) out.push({ tone: "ok", text: `The second harmonic is stronger than the first (H1–H2 ${t.h1h2Db.toFixed(0)} dB), a pattern associated with firmer phonation — or simply with the vowel boosting it. It's a weak predictor on its own; if singing feels effortful, try a lighter onset.`, sources: HB });
  else out.push({ tone: "good", text: `Balanced harmonic levels (H1–H2 ${t.h1h2Db.toFixed(0)} dB). On its own this is a weak indicator of voice quality.`, sources: HB });

  if (t.ringDb < RING_FLOOR_DB) out.push({ tone: "ok", text: "There was no measurable energy in the 2–4 kHz “ring” region in this take. Very soft or dark singing, or a band-limited microphone (e.g. Bluetooth), can cause this." });
  else out.push({ tone: "ok", text: `Energy in the 2–4 kHz “ring” region is ${t.ringDb.toFixed(0)} dB relative to the lower spectrum. In trained classical voices this region forms the “singer's formant”, which helps a voice carry; other styles use it differently, so track it over time rather than aiming for a number.`, sources: ["sundberg1974"] });

  if (t.levelSdDb <= 1.5) out.push({ tone: "good", text: `Very steady loudness through the hold (±${t.levelSdDb.toFixed(1)} dB).` });
  else if (t.levelSdDb <= 3) out.push({ tone: "good", text: `Steady loudness (±${t.levelSdDb.toFixed(1)} dB).` });
  else out.push({ tone: "ok", text: `Loudness varied by ±${t.levelSdDb.toFixed(1)} dB. Aim for an even, unhurried airflow.` });
  return out;
}

export function interpretPattern(m: PatternMetrics, fast: boolean): Observation[] {
  const out: Observation[] = [];
  const pct = Math.round(m.hitRate * 100);
  const what = fast ? "run" : "pattern";
  if (m.hitRate >= 0.9) out.push({ tone: "good", text: `You hit ${m.hits} of ${m.total} notes (${pct}%) within half a semitone — a clean ${what}.`, sources: ["demorestPfordresher2015"] });
  else if (m.hitRate >= 0.6) out.push({ tone: "ok", text: `You hit ${m.hits} of ${m.total} notes (${pct}%) within half a semitone. Slow it down until every note lands, then build speed.`, sources: ["demorestPfordresher2015"] });
  else out.push({ tone: "focus", text: `You hit ${m.hits} of ${m.total} notes (${pct}%) within half a semitone. Practise at a slower tempo with the pitch display — real-time visual feedback helps most at this stage.`, sources: ["demorestPfordresher2015", "wilson2005"] });
  if (m.meanAbsCents !== null) out.push({ tone: m.meanAbsCents <= 25 ? "good" : "ok", text: `Notes you sang were ${m.meanAbsCents.toFixed(0)} cents from their targets on average (lay listeners tolerate roughly 20–40).`, sources: ["larrouyMaestri"] });
  if (m.missed > 0) out.push({ tone: "ok", text: `${m.missed} note${m.missed > 1 ? "s were" : " was"} missed or blurred into a neighbour${fast ? " — common in fast runs; separate the notes slightly at first" : ""}.` });
  if (m.octaveOffset !== 0) out.push({ tone: "ok", text: `You sang it ${Math.abs(m.octaveOffset)} octave${Math.abs(m.octaveOffset) > 1 ? "s" : ""} ${m.octaveOffset > 0 ? "above" : "below"} the reference — that's fine and was scored as such.` });
  return out;
}
