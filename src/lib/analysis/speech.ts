/**
 * Speaking-voice pitch: habitual level and spread while reading aloud.
 * Context for interpreting singing (e.g. where the speaking voice sits within
 * the singing range). Not used for voice classification.
 */
import type { PitchFrame } from "@/lib/audio/pitch";
import { freqToMidi, DEFAULT_A4 } from "@/lib/audio/notes";
import { percentile } from "./stats";
import { frameStep, isVoiced, removeOctaveGlitches } from "./segments";

export interface SpeechMetrics {
  medianFreq: number;
  medianMidi: number;
  /** 10th–90th percentile of speaking pitch (fractional MIDI). */
  lowMidi: number;
  highMidi: number;
  voicedSec: number;
}

export const SPEECH_MIN_VOICED_SEC = 2;

export function analyseSpeech(frames: PitchFrame[], a4 = DEFAULT_A4): SpeechMetrics | null {
  const v = removeOctaveGlitches(frames).filter(isVoiced);
  const voicedSec = v.length * frameStep(frames);
  if (voicedSec < SPEECH_MIN_VOICED_SEC) return null;
  const f = v.map((x) => x.freq);
  const med = percentile(f, 50);
  return { medianFreq: med, medianMidi: freqToMidi(med, a4), lowMidi: freqToMidi(percentile(f, 10), a4), highMidi: freqToMidi(percentile(f, 90), a4), voicedSec };
}

export const READING_PASSAGE =
  "When the sunlight strikes raindrops in the air, they act as a prism and form a rainbow. The rainbow is a division of white light into many beautiful colours. These take the shape of a long round arch, with its path high above.";
