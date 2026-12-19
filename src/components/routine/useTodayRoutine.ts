"use client";
import { useMemo } from "react";
import { useAssessments, usePractice, useProfile } from "@/hooks/useStore";
import { generateRoutine, type Routine } from "@/lib/routine/generate";
import { useToday, previousDay } from "@/hooks/useToday";

/**
 * Today's routine for the current singer. Returns undefined until client
 * state has hydrated (dates are computed in the browser's local time zone).
 */
export function useTodayRoutine(gentle = false): { routine: Routine; today: string; done: Set<string>; practiceDates: string[] } | null | undefined {
  const profile = useProfile();
  const assessments = useAssessments();
  const practice = usePractice();
  const today = useToday();
  return useMemo(() => {
    if (profile === undefined || assessments === undefined || practice === undefined || today === null) return undefined;
    if (profile === null) return null;
    const latest = [...assessments].reverse().find((a) => a.profile);
    const yesterday = previousDay(today);
    const routine = generateRoutine({
      user: profile,
      vocal: latest?.profile ?? null,
      assessmentId: latest?.id ?? null,
      date: today,
      gentle,
      recent: practice.filter((p) => p.date === yesterday).map((p) => p.exerciseId),
    });
    return { routine, today, done: new Set(practice.filter((p) => p.date === today).map((p) => p.exerciseId)), practiceDates: [...new Set(practice.map((p) => p.date))] };
  }, [profile, assessments, practice, gentle, today]);
}
