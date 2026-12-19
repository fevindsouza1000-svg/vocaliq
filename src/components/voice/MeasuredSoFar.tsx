"use client";
import Link from "next/link";
import { useResults } from "@/hooks/useStore";
import { latest } from "@/lib/exercises/history";
import { EXERCISES, EXERCISE_ORDER } from "@/lib/exercises/catalog";
import { Card, CardTitle } from "@/components/ui/primitives";
import { ConfidenceBadge } from "@/components/exercises/parts";
import { headline, formatDate } from "@/components/exercises/RecentResults";

/** Latest saved measurement per exercise — real data only. */
export function MeasuredSoFar() {
  const results = useResults();
  if (!results || results.length === 0) return null;
  return (
    <Card className="mb-10">
      <CardTitle aside={<span className="text-xs text-paper-mute">Latest saved result per exercise</span>}>Measured so far</CardTitle>
      <ul className="divide-y divide-ink-700/70">
        {EXERCISE_ORDER.map((id) => {
          const r = latest(results, id);
          const e = EXERCISES[id];
          return (
            <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
              <div className="min-w-0">
                <p className="text-sm text-paper">{e.title}</p>
                {r ? (
                  <p className="mt-0.5 font-mono text-sm text-paper-dim tabular">
                    {headline(r)} <span className="font-sans text-xs text-paper-mute">· {formatDate(r.createdAt)}</span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-sm text-paper-mute">
                    Not measured yet —{" "}
                    <Link href={e.href} className="text-brass hover:underline">
                      try it
                    </Link>
                  </p>
                )}
              </div>
              {r && <ConfidenceBadge c={r.confidence} />}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-paper-mute">
        These are individual exercise results. Your full vocal profile — combining them with comfortable range, tone and visible technique — arrives with the guided assessment.
      </p>
    </Card>
  );
}
