/**
 * Single source of truth for feature availability. The UI reads this so that
 * unimplemented features are always labelled honestly — never simulated.
 * Update a status only when the feature is implemented AND tested.
 */
export type FeatureStatus = "available" | "in-development" | "planned";

export interface Feature {
  id: string;
  label: string;
  phase: number;
  status: FeatureStatus;
}

export const FEATURES = {
  onboarding: { id: "onboarding", label: "Onboarding & singer profile", phase: 1, status: "available" },
  micCheck: { id: "micCheck", label: "Microphone check & room noise floor", phase: 1, status: "available" },
  cameraCheck: { id: "cameraCheck", label: "Camera preview & framing guide", phase: 1, status: "available" },
  livePitch: { id: "livePitch", label: "Live pitch detection (F0, note, cents)", phase: 2, status: "available" },
  referenceTones: { id: "referenceTones", label: "Reference notes & Sa drone", phase: 2, status: "available" },
  pitchAccuracy: { id: "pitchAccuracy", label: "Pitch-matching accuracy scoring", phase: 2, status: "available" },
  sustainedNote: { id: "sustainedNote", label: "Sustained-note & stability analysis", phase: 2, status: "available" },
  vibrato: { id: "vibrato", label: "Vibrato rate & extent", phase: 2, status: "available" },
  recording: { id: "recording", label: "In-memory take recording & playback", phase: 2, status: "available" },
  toneFeatures: { id: "toneFeatures", label: "Tone features (harmonicity, H1–H2, ring, brightness)", phase: 2, status: "available" },
  range: { id: "range", label: "Observed range (glide)", phase: 2, status: "available" },
  tessitura: { id: "tessitura", label: "Comfortable range estimate (multi-exercise)", phase: 4, status: "available" },
  speaking: { id: "speaking", label: "Speaking-pitch analysis", phase: 4, status: "available" },
  songIntonation: { id: "songIntonation", label: "Held-note intonation in songs", phase: 4, status: "available" },
  agility: { id: "agility", label: "Agility & pattern exercises (scales, runs, sargam)", phase: 4, status: "available" },
  faceLandmarks: { id: "faceLandmarks", label: "Mouth, jaw & vowel-shape analysis (MediaPipe)", phase: 3, status: "available" },
  posture: { id: "posture", label: "Head movement & shoulder posture", phase: 3, status: "available" },
  tongueVisibility: { id: "tongueVisibility", label: "Visible tongue observation (experimental)", phase: 3, status: "available" },
  guidedAssessment: { id: "guidedAssessment", label: "Guided assessment", phase: 4, status: "available" },
  vocalProfile: { id: "vocalProfile", label: "Vocal profile with confidence levels", phase: 4, status: "available" },
  aiCoach: { id: "aiCoach", label: "AI coaching interpretation (opt-in, server key required)", phase: 4, status: "available" },
  routines: { id: "routines", label: "Personalised daily routines with timers", phase: 5, status: "available" },
  progressHistory: { id: "progressHistory", label: "Saved results history & trend charts", phase: 2, status: "available" },
  progress: { id: "progress", label: "Assessment comparisons & weekly/monthly views", phase: 5, status: "available" },
  cloudSync: { id: "cloudSync", label: "Optional account & cloud sync", phase: 5, status: "planned" },
} as const satisfies Record<string, Feature>;

export type FeatureId = keyof typeof FEATURES;
