/**
 * AI coach contract. The request carries ONLY structured, summarised
 * measurements and practice context — no name, no identifiers, no audio or
 * video. The response is constrained by a schema and then filtered so it can
 * only discuss focus areas the measurements support.
 */
import { z } from "zod";

export const FOCUS_AREAS = ["pitch-accuracy", "pitch-stability", "breath", "range", "tone-clarity", "vibrato", "intonation", "agility", "register", "articulation", "posture"] as const;
const Area = z.enum(FOCUS_AREAS);
const Conf = z.enum(["high", "medium", "low", "insufficient"]);

export const CoachInputSchema = z.object({
  singer: z.object({
    experience: z.enum(["beginner", "intermediate", "advanced", "professional"]),
    styles: z.array(z.string().max(40)).max(12),
    goals: z.array(z.string().max(60)).max(12),
    dailyMinutes: z.number().int().min(5).max(180),
    pathway: z.enum(["hindustani", "western"]),
  }),
  measurements: z
    .array(
      z.object({
        name: z.string().max(40),
        value: z.string().max(200).nullable(),
        confidence: Conf,
        evidence: z.string().max(300),
      }),
    )
    .max(16),
  strengths: z.array(z.object({ area: Area, text: z.string().max(400) })).max(10),
  focusAreas: z.array(z.object({ area: Area, priority: z.number().min(0).max(1), text: z.string().max(400) })).max(10),
  routine: z.array(z.object({ title: z.string().max(80), minutes: z.number().int().min(1).max(60), block: z.string().max(30) })).max(12),
  conditions: z.object({ noiseClass: z.enum(["quiet", "moderate", "noisy"]).nullable(), stepsSkipped: z.number().int().min(0).max(10) }),
});
export type CoachInput = z.infer<typeof CoachInputSchema>;

export const CoachResponseSchema = z.object({
  summary: z.string().describe("2–4 sentences: what the measurements say overall, citing numbers exactly as given."),
  priorities: z
    .array(
      z.object({
        area: Area.describe("Must be one of the singer's listed focus areas."),
        whyItMatters: z.string().describe("Why this area matters for this singer's style and goals."),
        howToApproach: z.string().describe("Practical approach over the coming weeks."),
        todayTip: z.string().describe("One concrete thing to notice in today's routine."),
      }),
    )
    .describe("Up to three, in the singer's priority order."),
  routineNotes: z.string().describe("How today's routine items connect to the priorities."),
  encouragement: z.string().describe("One or two sentences acknowledging measured strengths."),
  dataCaveats: z.string().describe("Which conclusions are uncertain because of low confidence, skipped steps or noisy conditions. Empty string if none."),
});
export type CoachResponse = z.infer<typeof CoachResponseSchema>;

/**
 * Grounding filter: keep only priorities whose area the measurements actually
 * flagged (or, when nothing was flagged, areas implied by the listed goals).
 */
export function groundResponse(input: CoachInput, r: CoachResponse): CoachResponse {
  const allowed = new Set<string>(input.focusAreas.map((f) => f.area));
  const priorities = r.priorities.filter((p) => allowed.has(p.area)).slice(0, 3);
  return { ...r, priorities };
}
