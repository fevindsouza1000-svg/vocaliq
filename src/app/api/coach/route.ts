import { connection } from "next/server";
import { CoachInputSchema } from "@/lib/coach/schema";
import { allowRequest, coachConfigured, runCoach } from "@/lib/coach/server";

/** Whether the AI coach is available on this deployment (no secrets returned). */
export async function GET() {
  // Read the environment at request time, not at build time.
  await connection();
  return Response.json({ configured: coachConfigured() });
}

/**
 * Accepts ONLY the structured coach payload (validated, size-limited).
 * No audio, video or personal identifiers are accepted or forwarded.
 */
export async function POST(req: Request) {
  if (!coachConfigured()) return Response.json({ error: "not_configured" }, { status: 503 });
  const raw = await req.text();
  if (raw.length > 20_000) return Response.json({ error: "too_large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = CoachInputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "invalid_input" }, { status: 400 });
  const client = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowRequest(client)) return Response.json({ error: "rate_limited" }, { status: 429 });

  const out = await runCoach(parsed.data);
  if (!out.ok) return Response.json({ error: out.error }, { status: out.status });
  return Response.json({ response: out.response, servedBy: out.servedBy });
}
