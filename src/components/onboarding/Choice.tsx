"use client";
import { Check } from "lucide-react";
import { cx } from "@/components/ui/primitives";

export function ChoiceCard({ selected, onClick, label, hint }: { selected: boolean; onClick: () => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cx(
        "group flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors duration-200",
        selected ? "border-brass/60 bg-brass-glow" : "border-ink-700 bg-ink-900 hover:border-ink-500",
      )}
    >
      <span
        className={cx(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
          selected ? "border-brass bg-brass text-ink-950" : "border-ink-500 text-transparent",
        )}
      >
        <Check size={12} strokeWidth={3} />
      </span>
      <span>
        <span className="block text-[15px] text-paper">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-paper-mute">{hint}</span>}
      </span>
    </button>
  );
}

export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cx(
        "h-10 rounded-full border px-4 text-sm transition-colors duration-200",
        selected ? "border-brass/60 bg-brass-glow text-paper" : "border-ink-600 text-paper-dim hover:border-ink-500 hover:text-paper",
      )}
    >
      {children}
    </button>
  );
}

export function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}
