import { describe, it, expect } from "vitest";
import { generateRoutine, candidates, REST_ID, type RoutineInput } from "../generate";
import { LIBRARY, findExercise } from "../library";
import { buildProfile } from "@/lib/assessment/profile";
import { assessment, hold, match, trial } from "@/lib/assessment/__tests__/fixtures";

const user = (o: Partial<RoutineInput["user"]> = {}): RoutineInput["user"] => ({ experience: "intermediate", styles: ["pop"], goals: ["pitch-accuracy"], dailyMinutes: 25, ...o });
const weakPitch = buildProfile(assessment({ match: match([trial(52, 50, false), trial(54, -45), trial(56, -60, false)], 52, "flat") }));
const weakBreath = buildProfile(assessment({ vowel: hold(null, { phonationSec: 3.5, stabilityCents: 5 }) }));

describe("library", () => {
  it("every exercise has complete coaching content", () => {
    for (const e of LIBRARY) {
      expect(e.what.length, e.id).toBeGreaterThan(20);
      expect(e.why.length, e.id).toBeGreaterThan(20);
      expect(e.how.length, e.id).toBeGreaterThanOrEqual(1);
      expect(e.reps.length, e.id).toBeGreaterThan(3);
      expect(e.listenFor.length, e.id).toBeGreaterThanOrEqual(1);
      expect(e.avoid.length, e.id).toBeGreaterThanOrEqual(1);
    }
    expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
  });
});

describe("generateRoutine", () => {
  it("fills the time budget exactly with warm-up first and cool-down last", () => {
    for (const m of [10, 15, 20, 25, 30, 45, 60]) {
      const r = generateRoutine({ user: user({ dailyMinutes: m }), vocal: weakPitch, date: "2026-12-19" });
      expect(r.totalMinutes, `minutes ${m}`).toBe(m);
      expect(r.items[0].block).toBe("warmup");
      if (m >= 15) expect(r.items[r.items.length - 1].block).toBe("cooldown");
      r.items.forEach((it) => expect(it.minutes).toBeGreaterThanOrEqual(1));
    }
  });

  it("prioritises the singer's measured weaknesses — different voices get different routines", () => {
    const a = generateRoutine({ user: user(), vocal: weakPitch, date: "2026-12-19" });
    const b = generateRoutine({ user: user(), vocal: weakBreath, date: "2026-12-19" });
    expect(a.items[1].block).toBe("pitch-accuracy");
    expect(a.items[1].reason).toContain("Focus #1");
    expect(b.items.some((it) => it.block === "breath")).toBe(true);
    expect(a.items.map((i) => i.exerciseId)).not.toEqual(b.items.map((i) => i.exerciseId));
    expect(a.basis).toBe("assessment");
  });

  it("gives the top focus area the most time", () => {
    const r = generateRoutine({ user: user({ dailyMinutes: 30 }), vocal: weakPitch, date: "2026-12-19" });
    const focus = r.items.filter((i) => !["warmup", "cooldown", "song", "rest"].includes(i.block));
    expect(focus[0].minutes).toBeGreaterThanOrEqual(Math.max(...focus.slice(1).map((f) => f.minutes)));
  });

  it("uses the Hindustani pathway for Hindustani singers", () => {
    const r = generateRoutine({ user: user({ styles: ["hindustani"] }), vocal: weakPitch, date: "2026-12-19" });
    const pathways = r.items.filter((i) => i.exerciseId !== REST_ID).map((i) => findExercise(i.exerciseId)!.pathway);
    expect(pathways).toContain("hindustani");
    expect(pathways).not.toContain("western");
  });

  it("never gives beginners demanding exercises", () => {
    for (let d = 1; d <= 20; d++) {
      const r = generateRoutine({ user: user({ experience: "beginner", dailyMinutes: 45 }), vocal: weakPitch, date: `2026-12-${String(d).padStart(2, "0")}` });
      r.items.filter((i) => i.exerciseId !== REST_ID).forEach((i) => expect(findExercise(i.exerciseId)!.intensity).not.toBe("demanding"));
    }
  });

  it("gentle days halve the time and use only gentle exercises", () => {
    const r = generateRoutine({ user: user({ dailyMinutes: 30 }), vocal: weakPitch, date: "2026-12-19", gentle: true });
    expect(r.totalMinutes).toBe(15);
    expect(r.gentle).toBe(true);
    r.items.forEach((i) => expect(findExercise(i.exerciseId)!.intensity).toBe("gentle"));
  });

  it("adds a rest break to long routines", () => {
    expect(generateRoutine({ user: user({ dailyMinutes: 45 }), vocal: weakPitch, date: "2026-12-19" }).items.some((i) => i.exerciseId === REST_ID)).toBe(true);
    expect(generateRoutine({ user: user({ dailyMinutes: 20 }), vocal: weakPitch, date: "2026-12-19" }).items.some((i) => i.exerciseId === REST_ID)).toBe(false);
  });

  it("falls back to goals, labelled provisional, without an assessment", () => {
    const r = generateRoutine({ user: user({ goals: ["breath-control"] }), vocal: null, date: "2026-12-19" });
    expect(r.basis).toBe("goals");
    expect(r.items.some((i) => i.block === "breath")).toBe(true);
    expect(r.items.find((i) => i.block === "breath")!.reason).toContain("Take the assessment");
  });

  it("is deterministic per date and varies across days", () => {
    const inp = { user: user({ dailyMinutes: 30, styles: ["hindustani"] as RoutineInput["user"]["styles"] }), vocal: weakPitch };
    const d1 = generateRoutine({ ...inp, date: "2026-12-19" });
    expect(generateRoutine({ ...inp, date: "2026-12-19" })).toEqual(d1);
    const ids = new Set<string>();
    for (let d = 1; d <= 7; d++) generateRoutine({ ...inp, date: `2026-12-${String(d).padStart(2, "0")}` }).items.forEach((i) => ids.add(i.exerciseId));
    expect(ids.size).toBeGreaterThan(d1.items.length);
  });

  it("only offers exercises matching level and pathway", () => {
    candidates("agility", { user: user({ experience: "beginner" }), vocal: null, date: "2026-12-19" }).forEach((e) => expect(e.levels).toContain("beginner"));
  });
});

import { exerciseEvidence } from "../evidence";
import { SOURCES } from "@/lib/evidence/sources";
describe("exercise evidence", () => {
  it("labels every exercise and only cites registered sources", () => {
    for (const e of LIBRARY) {
      const ev = exerciseEvidence(e.id);
      expect(ev.note.length, e.id).toBeGreaterThan(20);
      for (const s of ev.sources) expect(SOURCES[s], `${e.id}:${s}`).toBeTruthy();
      if (ev.level === "trial" || ev.level === "studies") expect(ev.sources.length, e.id).toBeGreaterThan(0);
    }
  });
  it("marks semi-occluded exercises as trial-backed and the rest honestly", () => {
    expect(exerciseEvidence("warm-straw").level).toBe("trial");
    expect(exerciseEvidence("hi-gamak").level).toBe("practice");
  });
});
