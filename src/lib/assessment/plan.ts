/**
 * The guided assessment sequence (spec §5). Each step lists what it is meant
 * to measure and which feature(s) must be available before it can run.
 */
import type { FeatureId } from "@/lib/features";

export interface AssessmentStepDef {
  id: string;
  title: string;
  instruction: string;
  measures: string[];
  requires: FeatureId[];
  camera?: boolean;
  minutes: number;
}

export const ASSESSMENT_STEPS: AssessmentStepDef[] = [
  { id: "profile", title: "Voice introduction", instruction: "Confirm your profile and singing background.", measures: ["Context for interpreting results"], requires: ["onboarding"], minutes: 1 },
  { id: "speaking", title: "Speaking voice", instruction: "Read a short passage in your natural speaking voice.", measures: ["Habitual speaking pitch", "Speaking pitch range"], requires: ["speaking"], minutes: 1 },
  { id: "vowel", title: "Sustained vowel", instruction: "Hold a comfortable “ah” for as long as is easy.", measures: ["Pitch stability", "Tone features", "Breathiness indicators"], requires: ["sustainedNote", "toneFeatures"], minutes: 1 },
  { id: "match", title: "Pitch matching", instruction: "Listen to a reference note and sing it back.", measures: ["Accuracy in cents", "Sharp/flat tendency", "Settling time"], requires: ["pitchAccuracy"], minutes: 2 },
  { id: "scale", title: "Range glide", instruction: "Glide from the middle of your voice down to your lowest comfortable note, then up to your highest.", measures: ["Observed range"], requires: ["range"], minutes: 2 },
  { id: "sustain", title: "Held notes across your range", instruction: "Hold a low, a middle and a high note chosen from inside the range you just showed.", measures: ["Accuracy & steadiness per pitch", "Comfortable range estimate"], requires: ["sustainedNote", "tessitura"], minutes: 2 },
  { id: "agility", title: "Agility", instruction: "Sing a quick five-note run at increasing tempos.", measures: ["Note transition clarity", "Run accuracy"], requires: ["agility"], minutes: 2 },
  { id: "breath", title: "Breath indicators", instruction: "Measured from your sustained vowel: how long and how evenly you held a comfortable note.", measures: ["Comfortable hold length", "Loudness steadiness"], requires: ["sustainedNote", "toneFeatures"], minutes: 0 },
  { id: "visual", title: "Mouth & posture (camera)", instruction: "Sing AH, EE, OO, EH, OH facing the camera.", measures: ["Mouth opening per vowel", "Jaw movement", "Head & shoulder alignment"], requires: ["faceLandmarks", "posture"], camera: true, minutes: 2 },
  { id: "song", title: "Short song", instruction: "Sing 30–60 seconds of a song you know well.", measures: ["Held-note centring", "Steadiness within notes"], requires: ["songIntonation"], minutes: 2 },
];
