/** Singer profile collected during onboarding. Stored locally by default. */

export type Experience = "beginner" | "intermediate" | "advanced" | "professional";

export type SingingStyle =
  | "pop"
  | "rock"
  | "contemporary"
  | "western-classical"
  | "hindustani"
  | "carnatic"
  | "gospel"
  | "playback"
  | "musical-theatre"
  | "jazz"
  | "folk";

export type Goal =
  | "pitch-accuracy"
  | "range"
  | "breath-control"
  | "tone"
  | "agility"
  | "vibrato"
  | "register-transitions"
  | "confidence"
  | "riyaz"
  | "audition";

export type Notation = "western" | "sargam";

export interface UserProfile {
  schemaVersion: 1;
  displayName: string;
  experience: Experience;
  styles: SingingStyle[];
  goals: Goal[];
  dailyMinutes: number;
  cameraAnalysis: boolean;
  /** Concert pitch reference, Hz. */
  a4: number;
  /** User's chosen tonic (Sa) as MIDI note; null until chosen. */
  saMidi: number | null;
  notation: Notation;
  /** Explicit opt-in to send summarised measurements (never audio/video) to the AI coach. */
  aiCoachConsent?: boolean;
  /** Dashboard "how to use" banner dismissed. */
  guideDismissed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export const EXPERIENCE_OPTIONS: { value: Experience; label: string; hint: string }[] = [
  { value: "beginner", label: "Beginner", hint: "New to singing or no formal training." },
  { value: "intermediate", label: "Intermediate", hint: "Some lessons or regular practice; comfortable with basic pitch." },
  { value: "advanced", label: "Advanced", hint: "Years of training; working on refinement and control." },
  { value: "professional", label: "Professional", hint: "Perform, record or teach regularly." },
];

export const STYLE_OPTIONS: { value: SingingStyle; label: string }[] = [
  { value: "pop", label: "Pop" },
  { value: "rock", label: "Rock" },
  { value: "contemporary", label: "Contemporary / R&B" },
  { value: "western-classical", label: "Western classical" },
  { value: "hindustani", label: "Hindustani classical" },
  { value: "carnatic", label: "Carnatic" },
  { value: "gospel", label: "Gospel / worship" },
  { value: "playback", label: "Playback / film" },
  { value: "musical-theatre", label: "Musical theatre" },
  { value: "jazz", label: "Jazz" },
  { value: "folk", label: "Folk" },
];

export const GOAL_OPTIONS: { value: Goal; label: string }[] = [
  { value: "pitch-accuracy", label: "Sing more in tune" },
  { value: "range", label: "Extend my comfortable range" },
  { value: "breath-control", label: "Better breath control" },
  { value: "tone", label: "Improve tone quality" },
  { value: "agility", label: "Runs and agility" },
  { value: "vibrato", label: "Develop vibrato" },
  { value: "register-transitions", label: "Smoother register transitions" },
  { value: "confidence", label: "Sing with confidence" },
  { value: "riyaz", label: "Structured riyaz" },
  { value: "audition", label: "Prepare for auditions or performances" },
];

export const PRACTICE_TIME_OPTIONS = [10, 15, 20, 30, 45, 60];

export function labelFor<T extends string>(options: { value: T; label: string }[], v: T): string {
  return options.find((o) => o.value === v)?.label ?? v;
}

export function defaultNotation(styles: SingingStyle[]): Notation {
  return styles.includes("hindustani") || styles.includes("carnatic") ? "sargam" : "western";
}
