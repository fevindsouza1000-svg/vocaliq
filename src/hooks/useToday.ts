"use client";
import { useSyncExternalStore } from "react";
import { localDate } from "@/lib/exercises/history";

/** Local calendar date (YYYY-MM-DD), re-read every minute so it rolls over at midnight. Null on the server. */
export function useToday(): string | null {
  return useSyncExternalStore(
    (cb) => {
      const iv = setInterval(cb, 60_000);
      return () => clearInterval(iv);
    },
    () => localDate(),
    () => null,
  );
}

/** The calendar day before `date` (YYYY-MM-DD). Pure. */
export function previousDay(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return localDate(d);
}
