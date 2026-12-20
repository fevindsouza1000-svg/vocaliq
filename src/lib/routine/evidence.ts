/** Evidence behind each practice exercise — stated as strongly as the research allows, no more. */
import type { Evidence } from "@/lib/evidence/sources";

const SOVT: Evidence = {
  level: "trial",
  sources: ["titze2006", "kapsnerSmith2015"],
  note: "Semi-occluded vocal tract exercises (straws, lip trills, humming) have a physiological rationale and improved voice outcomes in a randomised trial of people with voice disorders. Evidence specifically in healthy singers is less direct.",
};

const VISUAL_FEEDBACK: Evidence = {
  level: "studies",
  sources: ["wilson2005", "pfordresherBrown2007"],
  note: "Singing with real-time visual pitch feedback produced short-term accuracy gains in studies, especially for beginners; long-term effects are mixed. Inaccurate singing is usually a matching problem rather than a hearing problem, which practice targets.",
};

const PRACTICE: Evidence = {
  level: "practice",
  sources: [],
  note: "Standard in voice teaching, but there is little controlled research on its specific effect. Treat it as expert practice, not proven training.",
};

const WARMUP_NOTE = " Warm-ups in general: singers consistently report less effort and fatigue, but measured physiological effects are small and inconsistent.";

const MAP: Record<string, Evidence> = {
  "warm-lip-trill": { ...SOVT, note: SOVT.note + WARMUP_NOTE, sources: [...SOVT.sources, "warmupReview"] },
  "warm-straw": { ...SOVT, note: SOVT.note + WARMUP_NOTE, sources: [...SOVT.sources, "warmupReview"] },
  "warm-omkar": { ...SOVT, note: "Humming is a semi-occluded exercise. " + SOVT.note + WARMUP_NOTE, sources: [...SOVT.sources, "warmupReview"] },
  "cool-hum": { ...SOVT, note: "Humming is a semi-occluded exercise. " + SOVT.note },
  "tc-ng": { ...SOVT, note: "The “ng” is a semi-occluded (nasal) sound. " + SOVT.note },
  "pa-match": VISUAL_FEEDBACK,
  "pa-sing-check": VISUAL_FEEDBACK,
  "hi-sa-identify": VISUAL_FEEDBACK,
  "in-slow-phrase": VISUAL_FEEDBACK,
  "st-even-holds": VISUAL_FEEDBACK,
};

export function exerciseEvidence(id: string): Evidence {
  return MAP[id] ?? PRACTICE;
}
