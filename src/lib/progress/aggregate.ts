/** Practice totals per week / month for the Progress view. Pure. */
import type { PracticeEntry } from "@/lib/storage/local-store";

export interface Bucket {
  label: string;
  start: string; // YYYY-MM-DD
  minutes: number;
  days: number;
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Monday-start weeks, oldest first, ending with the week containing `today`. */
export function weeklyBuckets(entries: PracticeEntry[], today: string, weeks = 8): Bucket[] {
  const t = new Date(`${today}T12:00:00`);
  const monday = new Date(t);
  monday.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  const out: Bucket[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const s = new Date(monday);
    s.setDate(monday.getDate() - 7 * w);
    const e = new Date(s);
    e.setDate(s.getDate() + 6);
    const [from, to] = [ymd(s), ymd(e)];
    const inWeek = entries.filter((x) => x.date >= from && x.date <= to);
    out.push({ label: s.toLocaleDateString(undefined, { day: "numeric", month: "short" }), start: from, minutes: Math.round(inWeek.reduce((n, x) => n + x.seconds, 0) / 60), days: new Set(inWeek.map((x) => x.date)).size });
  }
  return out;
}

export function monthlyBuckets(entries: PracticeEntry[], today: string, months = 6): Bucket[] {
  const t = new Date(`${today}T12:00:00`);
  const out: Bucket[] = [];
  for (let m = months - 1; m >= 0; m--) {
    const s = new Date(t.getFullYear(), t.getMonth() - m, 1, 12);
    const key = ymd(s).slice(0, 7);
    const inMonth = entries.filter((x) => x.date.startsWith(key));
    out.push({ label: s.toLocaleDateString(undefined, { month: "short" }), start: ymd(s), minutes: Math.round(inMonth.reduce((n, x) => n + x.seconds, 0) / 60), days: new Set(inMonth.map((x) => x.date)).size });
  }
  return out;
}
