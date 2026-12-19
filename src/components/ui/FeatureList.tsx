import { FEATURES, type FeatureId } from "@/lib/features";
import { StatusBadge } from "./primitives";

/** Honest list of what is and isn't implemented yet. */
export function FeatureList({ ids }: { ids?: FeatureId[] }) {
  const list = (ids ?? (Object.keys(FEATURES) as FeatureId[])).map((id) => FEATURES[id]);
  return (
    <ul className="divide-y divide-ink-700/70">
      {list.map((f) => (
        <li key={f.id} className="flex items-center justify-between gap-3 py-2.5">
          <span className="text-sm text-paper-dim">
            {f.label}
            <span className="ml-2 font-mono text-[10px] text-paper-faint">P{f.phase}</span>
          </span>
          <StatusBadge status={f.status} />
        </li>
      ))}
    </ul>
  );
}
