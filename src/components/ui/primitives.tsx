import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { FeatureStatus } from "@/lib/features";

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(" ");
}

/* ----------------------------- Buttons ----------------------------- */

type Variant = "primary" | "secondary" | "ghost" | "danger";
const variantClass: Record<Variant, string> = {
  primary: "bg-brass text-ink-950 hover:bg-[#e0b26b] disabled:bg-ink-600 disabled:text-paper-mute",
  secondary: "bg-ink-800 text-paper border border-ink-600 hover:border-ink-500 hover:bg-ink-700 disabled:text-paper-faint",
  ghost: "text-paper-dim hover:text-paper hover:bg-ink-800 disabled:text-paper-faint",
  danger: "bg-transparent text-off border border-off/40 hover:bg-off/10",
};
const base =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 h-11 text-sm font-medium tracking-wide transition-colors duration-200 disabled:cursor-not-allowed select-none";

export function Button({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cx(base, variantClass[variant], className)} {...p} />;
}

export function ButtonLink({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cx(base, variantClass[variant], className)} {...p} />;
}

/* ------------------------------ Layout ----------------------------- */

export function Card({ className, flush, ...p }: ComponentProps<"section"> & { flush?: boolean }) {
  return <section className={cx("relative rounded-2xl border border-ink-700 bg-ink-900/80", !flush && "p-5 sm:p-6", className)} {...p} />;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-[11px] font-medium uppercase tracking-[0.18em] text-paper-mute", className)}>{children}</p>;
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8 sm:mb-10">
      {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
      <h1 className="font-display text-4xl leading-[1.05] text-paper sm:text-5xl">{title}</h1>
      {children && <div className="mt-4 max-w-2xl text-[15px] leading-relaxed text-paper-dim">{children}</div>}
    </header>
  );
}

export function CardTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <h2 className="font-display text-2xl leading-tight text-paper">{children}</h2>
      {aside}
    </div>
  );
}

/* ------------------------------ Status ----------------------------- */

const statusStyle: Record<FeatureStatus, { label: string; cls: string }> = {
  available: { label: "Available", cls: "text-tune border-tune/30 bg-tune/5" },
  "in-development": { label: "In development", cls: "text-warn border-warn/30 bg-warn/5" },
  planned: { label: "Planned", cls: "text-paper-mute border-ink-600 bg-ink-800" },
};

export function StatusBadge({ status, className }: { status: FeatureStatus; className?: string }) {
  const s = statusStyle[status];
  return (
    <span className={cx("inline-flex h-6 shrink-0 items-center rounded-full border px-2.5 text-[11px] font-medium tracking-wide", s.cls, className)}>
      {s.label}
    </span>
  );
}

export function Pill({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "tune" | "warn" | "off" | "brass"; className?: string }) {
  const t = {
    neutral: "text-paper-dim border-ink-600 bg-ink-800",
    tune: "text-tune border-tune/30 bg-tune/5",
    warn: "text-warn border-warn/30 bg-warn/5",
    off: "text-off border-off/30 bg-off/5",
    brass: "text-brass border-brass/30 bg-brass-glow",
  }[tone];
  return <span className={cx("inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium", t, className)}>{children}</span>;
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-ink-600 p-6 sm:p-8">
      {icon && <div className="text-paper-mute">{icon}</div>}
      <h3 className="font-display text-2xl text-paper">{title}</h3>
      {children && <div className="max-w-xl text-sm leading-relaxed text-paper-dim">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Notice({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "warn" | "off" }) {
  const t = { neutral: "border-ink-600 text-paper-dim", warn: "border-warn/30 text-warn", off: "border-off/40 text-off" }[tone];
  return <div className={cx("rounded-xl border bg-ink-850 px-4 py-3 text-sm leading-relaxed", t)}>{children}</div>;
}
