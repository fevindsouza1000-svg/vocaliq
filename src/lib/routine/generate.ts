/**
 * Daily routine generator. Pure and deterministic for a given input and date.
 *
 * Structure: warm-up → focus blocks (from the vocal profile's ranked focus
 * areas, or from goals when there's no assessment yet) → [rest] → song
 * application → cool-down. Exercise choice respects experience level,
 * pathway (Hindustani vs Western) and intensity, and rotates daily.
 */
import type { FocusArea, VocalProfile } from "@/lib/assessment/profile";
import { GOAL_AREAS } from "@/lib/assessment/profile";
import { GOAL_OPTIONS, labelFor, type UserProfile } from "@/lib/profile/types";
import { LIBRARY, type Block, type PracticeExercise } from "./library";

export const REST_ID = "rest";

export interface RoutineItem {
  exerciseId: string;
  block: Block | "rest";
  minutes: number;
  reason: string;
}

export interface Routine {
  date: string;
  totalMinutes: number;
  basis: "assessment" | "goals";
  gentle: boolean;
  assessmentId: string | null;
  items: RoutineItem[];
}

export interface RoutineInput {
  user: Pick<UserProfile, "experience" | "styles" | "goals" | "dailyMinutes">;
  vocal: VocalProfile | null;
  assessmentId?: string | null;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  gentle?: boolean;
  /** Exercise ids practised recently, to vary the routine. */
  recent?: string[];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function dayNumber(date: string): number {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function pathwayFor(styles: UserProfile["styles"]): "hindustani" | "western" {
  return styles.includes("hindustani") || styles.includes("carnatic") ? "hindustani" : "western";
}

export function candidates(block: Block, input: RoutineInput): PracticeExercise[] {
  const pref = pathwayFor(input.user.styles);
  const level = input.user.experience;
  return LIBRARY.filter(
    (e) =>
      e.blocks.includes(block) &&
      e.levels.includes(level) &&
      (e.pathway === "any" || e.pathway === pref) &&
      (input.gentle ? e.intensity === "gentle" : level === "beginner" ? e.intensity !== "demanding" : true),
  ).sort((a, b) => (b.pathway === pref ? 1 : 0) - (a.pathway === pref ? 1 : 0) || a.id.localeCompare(b.id));
}

function pick(block: Block, input: RoutineInput, used: Set<string>): PracticeExercise | null {
  const list = candidates(block, input).filter((e) => !used.has(e.id));
  if (list.length === 0) return null;
  const fresh = list.filter((e) => !input.recent?.includes(e.id));
  // Prefer the user's pathway-specific exercises, rotating daily among them.
  const pref = pathwayFor(input.user.styles);
  const pool = (fresh.length ? fresh : list).filter((e, _, arr) => (arr.some((x) => x.pathway === pref) ? e.pathway === pref || arr.length < 3 : true));
  const from = pool.length ? pool : list;
  return from[(dayNumber(input.date) + hash(block)) % from.length];
}

export function generateRoutine(input: RoutineInput): Routine {
  const gentle = !!input.gentle;
  const total = gentle ? Math.max(10, Math.round(input.user.dailyMinutes / 2)) : input.user.dailyMinutes;
  const used = new Set<string>();
  const items: RoutineItem[] = [];

  const warm = clamp(Math.round(total * 0.18), 2, 6);
  const cool = gentle || total >= 15 ? 2 : 0;
  const song = !gentle && total >= 20 ? clamp(Math.round(total * 0.15), 3, 8) : 0;
  const rest = !gentle && total >= 30 ? 1 : 0;
  let budget = total - warm - cool - song - rest;

  // Focus areas with priorities and reasons.
  let basis: Routine["basis"] = "assessment";
  let areas: { area: FocusArea; priority: number; reason: string }[] = [];
  if (input.vocal) {
    areas = input.vocal.focusAreas.filter((f) => f.priority > 0).map((f, i) => ({ area: f.area, priority: f.priority, reason: `Focus #${i + 1} from your assessment: ${f.text}` }));
    if (areas.length === 0) {
      areas = goalAreas(input).map((a) => ({ ...a, reason: `Maintenance — your assessment found no urgent focus areas, so this follows your goal: ${a.reason}` }));
    }
  } else {
    basis = "goals";
    areas = goalAreas(input).map((a) => ({ ...a, reason: `From your goal “${a.reason}”. Take the assessment for a plan based on your actual voice.` }));
  }
  if (areas.length === 0) areas = [{ area: "pitch-stability", priority: 0.5, reason: "Steady held notes support every other skill." }];

  const slots = budget >= 12 ? 3 : budget >= 6 ? 2 : 1;
  const chosen: { ex: PracticeExercise; priority: number; reason: string; block: FocusArea }[] = [];
  for (const a of areas) {
    if (chosen.length >= slots) break;
    const ex = pick(a.area, { ...input, gentle }, used);
    if (!ex) continue;
    used.add(ex.id);
    chosen.push({ ex, priority: Math.max(0.2, a.priority), reason: a.reason, block: a.area });
  }
  // Gentle days or narrow libraries may leave nothing: fall back to gentle stability/breath work.
  for (const b of ["pitch-stability", "breath", "tone-clarity"] as FocusArea[]) {
    if (chosen.length > 0) break;
    const ex = pick(b, { ...input, gentle }, used);
    if (ex) {
      used.add(ex.id);
      chosen.push({ ex, priority: 0.5, reason: gentle ? "Gentle, low-effort work for a tired voice." : "Steady, foundational practice.", block: b });
    }
  }

  const warmEx = pick("warmup", { ...input, gentle }, used);
  if (warmEx) {
    used.add(warmEx.id);
    items.push({ exerciseId: warmEx.id, block: "warmup", minutes: warm, reason: "Prepares your voice gently before focused work." });
  } else budget += warm;

  // Split the focus budget by priority (min 2 minutes each).
  const sumP = chosen.reduce((s, c) => s + c.priority, 0) || 1;
  const mins = chosen.map((c) => Math.max(2, Math.round((budget * c.priority) / sumP)));
  let diff = budget - mins.reduce((s, m) => s + m, 0);
  for (let i = 0; diff !== 0 && mins.length; i = (i + 1) % mins.length) {
    if (diff > 0) {
      mins[i]++;
      diff--;
    } else if (mins[i] > 2) {
      mins[i]--;
      diff++;
    } else if (mins.every((m) => m <= 2)) break;
  }
  chosen.forEach((c, i) => {
    items.push({ exerciseId: c.ex.id, block: c.block, minutes: mins[i], reason: c.reason });
    if (rest && i === Math.min(1, chosen.length - 1)) items.push({ exerciseId: REST_ID, block: "rest", minutes: rest, reason: "A short silent break. Sip some water and relax your jaw and shoulders." });
  });

  if (song) {
    const ex = pick("song", input, used);
    if (ex) {
      used.add(ex.id);
      items.push({ exerciseId: ex.id, block: "song", minutes: song, reason: "Applies today's focus to real music." });
    }
  }
  if (cool) {
    const ex = pick("cooldown", { ...input, gentle: true }, used);
    if (ex) items.push({ exerciseId: ex.id, block: "cooldown", minutes: cool, reason: "Brings your voice back to a relaxed state." });
  }

  const sum = items.reduce((s, it) => s + it.minutes, 0);
  const firstFocus = items.find((it) => it.block !== "warmup" && it.block !== "rest");
  if (firstFocus && sum !== total) firstFocus.minutes = Math.max(1, firstFocus.minutes + (total - sum));

  return { date: input.date, totalMinutes: items.reduce((s, it) => s + it.minutes, 0), basis, gentle, assessmentId: input.assessmentId ?? null, items };
}

function goalAreas(input: RoutineInput): { area: FocusArea; priority: number; reason: string }[] {
  const out: { area: FocusArea; priority: number; reason: string }[] = [];
  for (const g of input.user.goals) {
    for (const area of GOAL_AREAS[g] ?? []) {
      if (!out.some((o) => o.area === area)) out.push({ area, priority: 0.5, reason: labelFor(GOAL_OPTIONS, g) });
    }
  }
  return out;
}
