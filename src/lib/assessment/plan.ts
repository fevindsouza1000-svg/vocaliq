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
  { id: "speaking", title: "Speaking voice", instruction: "Read a short passage in your natural speaking voice.", measures: ["Habitual speaking pitch", "Speaking pitch range"], requires: ["livePitch", "range"], minutes: 1 },
  { id: "vowel", title: "Sustained vowel", instruction: "Hold a comfortable “ah” for as long as is easy.", measures: ["Pitch stability", "Tone features", "Breathiness indicators"], requires: ["sustainedNote", "toneFeatures"], minutes: 1 },
  { id: "match", title: "Pitch matching", instruction: "Listen to a reference note and sing it back.", measures: ["Accuracy in cents", "Sharp/flat tendency", "Settling time"], requires: ["pitchAccuracy"], minutes: 2 },
  { id: "scale", title: "Scale ascent & descent", instruction: "Sing a five-note scale up and down, moving the starting note step by step.", measures: ["Observed range", "Register transitions", "Interval accuracy"], requires: ["range", "pitchAccuracy"], minutes: 3 },
  { id: "sustain", title: "Sustained notes", instruction: "Hold notes low, middle and high in your comfortable range.", measures: ["Sustain duration", "Vibrato rate & extent", "Drift"], requires: ["sustainedNote", "vibrato"], minutes: 2 },
  { id: "agility", title: "Agility", instruction: "Sing a quick five-note run at increasing tempos.", measures: ["Note transition clarity", "Run accuracy"], requires: ["pitchAccuracy"], minutes: 2 },
  { id: "breath", title: "Breath & phrase", instruction: "Sing a long phrase on one breath, then a counted exhale on “sss”.", measures: ["Phrase length", "Intensity consistency", "Audible breath noise"], requires: ["sustainedNote", "toneFeatures"], minutes: 2 },
  { id: "visual", title: "Mouth & posture (camera)", instruction: "Sing AH, EE, OO, EH, OH facing the camera.", measures: ["Mouth opening per vowel", "Jaw movement", "Head & shoulder alignment"], requires: ["faceLandmarks", "posture"], camera: true, minutes: 2 },
  { id: "song", title: "Short song", instruction: "Sing 30–60 seconds of a song you know well.", measures: ["Accuracy in context", "Phrase breathing", "Expression indicators"], requires: ["pitchAccuracy", "sustainedNote"], minutes: 2 },
];
