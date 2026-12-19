import { describe, it, expect, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { buildCoachInput } from "../payload";
import { CoachInputSchema, groundResponse, type CoachResponse } from "../schema";
import { allowRequest, runCoach, SYSTEM_PROMPT } from "../server";
import { buildProfile } from "@/lib/assessment/profile";
import { generateRoutine } from "@/lib/routine/generate";
import { assessment, match, trial } from "@/lib/assessment/__tests__/fixtures";
import type { UserProfile } from "@/lib/profile/types";

const user: UserProfile = { schemaVersion: 1, displayName: "Asha Secret", experience: "intermediate", styles: ["hindustani"], goals: ["pitch-accuracy"], dailyMinutes: 25, cameraAnalysis: false, a4: 440, saMidi: 48, notation: "sargam", createdAt: "x", updatedAt: "x" };
const a = assessment({ match: match([trial(52, 50, false), trial(54, -45), trial(56, -60, false)], 52, "flat") });
a.profile = buildProfile(a, user.goals);
const routine = generateRoutine({ user, vocal: a.profile, date: "2026-12-19" });
const input = buildCoachInput(user, a, routine);

const reply: CoachResponse = {
  summary: "s",
  priorities: [
    { area: "pitch-accuracy", whyItMatters: "w", howToApproach: "h", todayTip: "t" },
    { area: "agility", whyItMatters: "w", howToApproach: "h", todayTip: "t" }, // not flagged → must be dropped
  ],
  routineNotes: "r",
  encouragement: "e",
  dataCaveats: "",
};

describe("coach payload", () => {
  it("is valid, structured and contains no personal identifiers or media", () => {
    expect(CoachInputSchema.safeParse(input).success).toBe(true);
    const json = JSON.stringify(input);
    expect(json).not.toContain("Asha");
    expect(json).not.toContain(a.id);
    expect(json).not.toMatch(/"samples"|"frames"|base64|data:(audio|video)/i);
    expect(json.length).toBeLessThan(20_000); // well under the route limit
    expect(input.singer.pathway).toBe("hindustani");
    expect(input.focusAreas[0].area).toBe("pitch-accuracy");
    expect(input.routine.length).toBe(routine.items.length);
  });
});

describe("grounding", () => {
  it("drops priorities the measurements don't support", () => {
    expect(groundResponse(input, reply).priorities.map((p) => p.area)).toEqual(["pitch-accuracy"]);
  });
});

function fakeClient(impl: () => unknown) {
  return { beta: { messages: { parse: vi.fn(impl) } } } as unknown as Pick<Anthropic, "beta">;
}

describe("runCoach", () => {
  it("requests Opus 5.5 with structured output and fallbacks, and grounds the reply", async () => {
    const client = fakeClient(async () => ({ stop_reason: "end_turn", parsed_output: reply, model: "claude-opus-5-5" }));
    const out = await runCoach(input, client);
    expect(out.ok && out.response.priorities).toHaveLength(1);
    const args = (client.beta.messages.parse as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(args.model).toBe("claude-opus-5-5");
    expect(args.fallbacks).toBe("default");
    expect(args.betas).toContain("server-side-fallback-2026-07-01");
    expect(args.system).toBe(SYSTEM_PROMPT);
    expect(args.output_config.format).toBeTruthy();
  });
  it("reports refusals and unusable output honestly", async () => {
    expect(await runCoach(input, fakeClient(async () => ({ stop_reason: "refusal", parsed_output: null, model: "m" })))).toMatchObject({ ok: false, error: "declined" });
    expect(await runCoach(input, fakeClient(async () => ({ stop_reason: "max_tokens", parsed_output: null, model: "m" })))).toMatchObject({ ok: false, error: "invalid_output" });
  });
  it("maps API errors", async () => {
    const authErr = new Anthropic.AuthenticationError(401, { type: "error" }, "bad key", new Headers());
    expect(await runCoach(input, fakeClient(async () => Promise.reject(authErr)))).toMatchObject({ ok: false, status: 503, error: "not_configured" });
  });
});

describe("allowRequest", () => {
  it("limits requests per client per window", () => {
    const now = 1_000_000;
    for (let i = 0; i < 3; i++) expect(allowRequest("t", 3, 1000, now + i)).toBe(true);
    expect(allowRequest("t", 3, 1000, now + 10)).toBe(false);
    expect(allowRequest("t", 3, 1000, now + 2000)).toBe(true);
  });
});

describe("system prompt", () => {
  it("forbids invented measurements, diagnosis and voice typing", () => {
    expect(SYSTEM_PROMPT).toMatch(/do not compute, estimate or invent/);
    expect(SYSTEM_PROMPT).toMatch(/Never diagnose/);
    expect(SYSTEM_PROMPT).toMatch(/voice type/);
  });
});
