"use client";
/**
 * Tester feedback (/feedback). Inserted into public.tester_feedback, which is
 * write-only through the API (see supabase/migrations/*_tester_feedback.sql).
 */
import type { ExerciseResult } from "@/lib/exercises/types";
import { cloud } from "./client";
import { clientInfo } from "./merge";

export interface FeedbackAnswers {
  device: string;
  headphones: "" | "yes" | "no" | "sometimes";
  background: "" | "none" | "some lessons" | "trained" | "professional";
  tradition: "" | "Western" | "Hindustani" | "both" | "other";
  pitchFollowed: string;
  wrongResult: string;
  unclear: string;
  camera: string;
  profileFair: string;
  broken: string;
  other: string;
}

export const EMPTY_ANSWERS: FeedbackAnswers = { device: "", headphones: "", background: "", tradition: "", pitchFollowed: "", wrongResult: "", unclear: "", camera: "", profileFair: "", broken: "", other: "" };

/** Session key the Device check uses to hand its report to the form. */
export const DEVICE_REPORT_KEY = "vocaliq:v1:feedback-device-report";

/** The singer's "Did this match?" verdicts with just enough context to interpret them — no audio, no names. */
export function matchFeedback(results: ExerciseResult[]) {
  return results
    .filter((r) => r.feedback)
    .map((r) => ({ exercise: r.exercise, verdict: r.feedback!.verdict, reason: r.feedback!.reason ?? null, confidence: r.confidence.level, noise: r.conditions.noiseClass, savedAt: r.createdAt }));
}

export function hasContent(a: FeedbackAnswers, deviceReport: string): boolean {
  return Object.values(a).some((v) => v.trim() !== "") || deviceReport.trim() !== "";
}

export async function submitFeedback(p: { id: string; answers: FeedbackAnswers; deviceReport: string; match: ReturnType<typeof matchFeedback> | null; contact: string }): Promise<"sent" | "offline" | "error"> {
  const sb = cloud();
  if (!sb) return "offline";
  const trim = (s: string, n: number) => s.trim().slice(0, n);
  const answers = Object.fromEntries(Object.entries(p.answers).map(([k, v]) => [k, trim(v, 2000)]));
  const { error } = await sb.from("tester_feedback").insert({
    id: p.id,
    answers,
    device_report: trim(p.deviceReport, 15000) || null,
    match_feedback: p.match && p.match.length ? p.match.slice(-200) : null,
    contact: trim(p.contact, 150) || null,
    client: clientInfo(navigator.userAgent),
  });
  return error ? "error" : "sent";
}

/** Plain-text copy of the answers, for when sending isn't possible. */
export function feedbackAsText(a: FeedbackAnswers, deviceReport: string): string {
  const lines = Object.entries(a).filter(([, v]) => v.trim()).map(([k, v]) => `${k}: ${v.trim()}`);
  if (deviceReport.trim()) lines.push("", "Device check:", deviceReport.trim());
  return lines.join("\n");
}
