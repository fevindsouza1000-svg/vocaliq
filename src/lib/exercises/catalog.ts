/**
 * Coaching content for each measured exercise (spec §7: what, why, how,
 * repetitions, listen for, avoid). Kept as data so routines can reuse it.
 */
import type { ExerciseId } from "./types";

export interface ExerciseInfo {
  id: ExerciseId;
  href: string;
  title: string;
  tagline: string;
  minutes: number;
  what: string;
  why: string;
  how: string[];
  reps: string;
  listenFor: string[];
  avoid: string[];
  measures: string[];
}

export const EXERCISES: Record<ExerciseId, ExerciseInfo> = {
  pattern: {
    id: "pattern",
    href: "/studio/patterns",
    title: "Scales, runs & sargam",
    tagline: "Hear a pattern in your key, sing it back, see every note.",
    minutes: 3,
    what: "Choose a pattern — a five-note scale, a fast run, an arpeggio, intervals, or sargam and alankars from your Sa. Listen to it, then sing it back. Each note is checked against its target.",
    why: "Scales and runs build accurate, agile pitch control; singing them with live visual feedback has been shown to help, especially for beginners.",
    how: [
      "Pick a pattern and a comfortable starting note (or your Sa).",
      "Press “Hear it & sing”: listen to the whole pattern — the microphone ignores it.",
      "When the bar turns red, sing it back on “la” or sargam, at a steady pace.",
    ],
    reps: "Three times per pattern; move the starting note up or down a step each time.",
    listenFor: ["Each note landing cleanly before you move on", "Even rhythm — speed comes after accuracy"],
    avoid: ["Rushing fast runs before the slow version is clean", "Pushing at the top of the pattern"],
    measures: ["Notes hit (within half a semitone)", "Average error per note", "Missed notes"],
  },
  "pitch-match": {
    id: "pitch-match",
    href: "/studio/match",
    title: "Pitch matching",
    tagline: "Hear a note, sing it back.",
    minutes: 3,
    what: "You'll hear five reference notes around your comfortable pitch. After each one, sing it back on “ah” or “la” and hold it steadily.",
    why: "Matching a reference is the foundation of singing in tune. It shows how accurately you land on notes, how quickly you settle, and whether you tend to sing sharp or flat.",
    how: [
      "First, sing any comfortable note for two seconds so we can centre the exercise on your voice.",
      "Listen to the whole reference note. Your microphone is ignored while it plays.",
      "When the bar turns red, sing the note back and hold it until the timer ends.",
    ],
    reps: "One set of five notes. Repeat the set up to three times per session.",
    listenFor: ["Landing on the note directly instead of sliding into it", "A steady, unwavering hold once you arrive"],
    avoid: ["Pushing louder to find the note — softer is easier to tune", "Guessing quickly; take a breath, then sing"],
    measures: ["Accuracy in cents", "Settling time", "Sharp/flat tendency"],
  },
  sustain: {
    id: "sustain",
    href: "/studio/sustain",
    title: "Sustained note",
    tagline: "Hold one note as steadily as you comfortably can.",
    minutes: 2,
    what: "Choose a comfortable note (or your Sa), take a relaxed breath, and hold it on “ah” for as long as is easy — up to 20 seconds.",
    why: "A held note reveals pitch stability, drift over the breath, vibrato and tone quality. Over time it's a simple indicator of how evenly you manage your air.",
    how: [
      "Pick a target note on the keyboard or use a note you sing. A target is optional — without one, only stability and vibrato are measured.",
      "Breathe low and easy, then start the note gently.",
      "Hold at a comfortable volume. Stop before you feel any strain.",
    ],
    reps: "Two or three holds, with a 30-second rest between them.",
    listenFor: ["An even tone from start to finish", "Pitch that doesn't sag as your air runs low"],
    avoid: ["Squeezing out the last seconds — stop while it still feels easy", "Forcing vibrato; let it appear (or not) on its own"],
    measures: ["Phonation length", "Stability & drift", "Vibrato rate and extent", "Offset from target", "Tone indicators"],
  },
  range: {
    id: "range",
    href: "/studio/range",
    title: "Range glide",
    tagline: "Explore how low and high your voice comfortably goes.",
    minutes: 2,
    what: "Starting in the middle of your voice, slide smoothly down to your lowest comfortable note, then up to your highest, on a gentle “oo” or a lip trill.",
    why: "This maps the pitches you can currently produce. It's one input to your vocal profile — your comfortable range (tessitura) is narrower and comes from several exercises, not one glide.",
    how: [
      "Start on a relaxed, speech-like pitch.",
      "Glide down slowly until the sound gets weak or breathy, then back up.",
      "Glide up slowly. Lighten the sound as you go higher; stop well before strain.",
    ],
    reps: "Two glides with rest between them. Keep the best take.",
    listenFor: ["A connected sound with no forced pushing", "Where the voice naturally changes quality — that's useful information, not a fault"],
    avoid: ["Shouting or squeezing for higher notes", "Pressing down hard for the lowest notes"],
    measures: ["Lowest and highest observed pitch", "Span in semitones"],
  },
};

export const EXERCISE_ORDER: ExerciseId[] = ["pitch-match", "sustain", "range", "pattern"];

export const SAFETY_NOTE =
  "Never sing through pain. Stop and rest if your voice feels tired, scratchy or strained. If hoarseness lasts more than four weeks — or sooner if you have pain, trouble breathing or swallowing, or are worried — see an ENT doctor (clinical guideline).";
