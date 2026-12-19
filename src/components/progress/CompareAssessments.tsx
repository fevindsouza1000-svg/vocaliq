"use client";
import { useState } from "react";
import type { AssessmentRecord } from "@/lib/assessment/types";
import { compareAssessments, type Verdict } from "@/lib/progress/compare";
import { Card, CardTitle, Notice, Pill } from "@/components/ui/primitives";
import { formatDate } from "@/components/exercises/RecentResults";
import { signed } from "@/lib/format";

const VERDICT: Record<Verdict, { label: string; tone: "tune" | "off" | "neutral" | "warn" }> = {
  improved: { label: "Improved", tone: "tune" },
  declined: { label: "Declined", tone: "off" },
  "no-clear-change": { label: "No clear change", tone: "neutral" },
  "not-comparable": { label: "Not comparable", tone: "warn" },
};

export function CompareAssessments({ assessments }: { assessments: AssessmentRecord[] }) {
  const list = assessments.filter((a) => a.profile);
  const [ai, setAi] = useState(Math.max(0, list.length - 2));
  const [bi, setBi] = useState(list.length - 1);
  if (list.length < 2) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-600 p-5">
        <p className="font-display text-xl text-paper-dim">Compare assessments</p>
        <p className="mt-2 text-sm text-paper-mute">{list.length === 0 ? "Take the guided assessment to start your history." : "Retake the assessment in a few weeks to compare — same microphone and room give the clearest comparison."}</p>
      </div>
    );
  }
  const a = list[Math.min(ai, list.length - 1)];
  const b = list[Math.min(bi, list.length - 1)];
  const { rows, notes } = compareAssessments(a, b);
  const opt = (x: AssessmentRecord, i: number) => (
    <option key={x.id} value={i}>
      {formatDate(x.completedAt ?? x.startedAt)}
    </option>
  );
  const sel = "h-10 rounded-xl border border-ink-600 bg-ink-850 px-3 text-sm text-paper focus:border-brass focus:outline-none";
  return (
    <Card>
      <CardTitle>Compare assessments</CardTitle>
      <div className="mb-5 flex flex-wrap items-center gap-3 text-sm text-paper-mute">
        <label className="flex items-center gap-2">
          Before
          <select className={sel} value={ai} onChange={(e) => setAi(Number(e.target.value))}>
            {list.map(opt)}
          </select>
        </label>
        <label className="flex items-center gap-2">
          After
          <select className={sel} value={bi} onChange={(e) => setBi(Number(e.target.value))}>
            {list.map(opt)}
          </select>
        </label>
      </div>
      {notes.length > 0 && (
        <div className="mb-4">
          <Notice tone="warn">Setup changed: {notes.join(" ")} Some metrics can&apos;t be compared fairly.</Notice>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.14em] text-paper-mute">
            <tr>
              <th className="py-2 font-normal">Measure</th>
              <th className="py-2 font-normal">Before</th>
              <th className="py-2 font-normal">After</th>
              <th className="py-2 font-normal">Change</th>
              <th className="py-2 font-normal">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-ink-700/70 align-top">
                <td className="py-2.5 text-paper">{r.name}</td>
                <td className="py-2.5 font-mono text-paper-dim tabular">{r.before === null ? "—" : `${r.before.toFixed(r.unit === "s" ? 1 : 0)} ${r.unit}`}</td>
                <td className="py-2.5 font-mono text-paper-dim tabular">{r.after === null ? "—" : `${r.after.toFixed(r.unit === "s" ? 1 : 0)} ${r.unit}`}</td>
                <td className="py-2.5 font-mono text-paper-dim tabular">{r.delta === null ? "—" : signed(r.delta, r.unit === "s" ? 1 : 0)}</td>
                <td className="py-2.5">
                  <Pill tone={VERDICT[r.verdict].tone}>{VERDICT[r.verdict].label}</Pill>
                  <p className="mt-1 max-w-xs text-xs text-paper-mute">{r.reason}</p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-paper-mute">“No clear change” means the difference is within the range we&apos;d expect between two sessions of the same voice. Thresholds are conservative and will be refined with more data.</p>
    </Card>
  );
}
