/**
 * Server-only coach logic. The API key is read from the server environment
 * and never sent to the browser. The client is injectable for tests.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { CoachResponseSchema, groundResponse, type CoachInput, type CoachResponse } from "./schema";

export const COACH_MODEL = "claude-opus-5-5";

export const SYSTEM_PROMPT = `You are VocalIQ's vocal coach. You receive a singer's context and structured measurements from browser-based singing exercises, plus today's practice routine. Write a short, warm, practical interpretation for the singer.

Ground every statement in the data you were given:
- Quote numbers exactly as provided; do not compute, estimate or invent any new measurement.
- Discuss only the listed focus areas as priorities, in the given order. Strengths come only from the listed strengths.
- Where a measurement's confidence is "low" or "insufficient", or steps were skipped, or the room was noisy, say plainly that the conclusion is uncertain.
- Never diagnose medical or vocal-health conditions and never assign a voice type (such as tenor or soprano). These measurements are acoustic indicators only.
- If the data suggests pain, strain or fatigue could be involved, recommend rest and, if hoarseness persists beyond four weeks (or sooner with pain or other worrying signs), an ENT doctor, per the AAO-HNS guideline.

Adapt to the singer: match vocabulary to their experience level; for the Hindustani pathway use terms such as Sa, swara, riyaz and alankar where natural. Use British English. Keep each field concise — the singer reads this between exercises.`;

export type CoachOutcome =
  | { ok: true; response: CoachResponse; servedBy: string }
  | { ok: false; status: number; error: "not_configured" | "declined" | "rate_limited" | "upstream" | "invalid_output" };

export function coachConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

type ParseClient = Pick<Anthropic, "beta">;

export async function runCoach(input: CoachInput, client: ParseClient = new Anthropic()): Promise<CoachOutcome> {
  try {
    const response = await client.beta.messages.parse({
      model: COACH_MODEL,
      max_tokens: 16000,
      // Server-side refusal fallback: if the model declines, the API reroutes by category.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(CoachResponseSchema) },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: `Singer data (JSON):\n${JSON.stringify(input)}` }],
    });
    if (response.stop_reason === "refusal") return { ok: false, status: 502, error: "declined" };
    if (response.stop_reason === "max_tokens" || !response.parsed_output) return { ok: false, status: 502, error: "invalid_output" };
    return { ok: true, response: groundResponse(input, response.parsed_output), servedBy: response.model };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return { ok: false, status: 503, error: "not_configured" };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, status: 429, error: "rate_limited" };
    if (e instanceof Anthropic.APIError) return { ok: false, status: 502, error: "upstream" };
    throw e;
  }
}

/** Minimal per-client limiter to protect the server's key (in-memory; per instance). */
const hits = new Map<string, number[]>();
export function allowRequest(key: string, limit = 8, windowMs = 3_600_000, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}
