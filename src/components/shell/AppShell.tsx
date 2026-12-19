"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Settings2, UserRound } from "lucide-react";
import { NAV, isActive } from "./nav";
import { Wordmark } from "./Wordmark";
import { LiveCaptureBar } from "./LiveCaptureBar";
import { useProfile } from "@/hooks/useStore";
import { cx } from "@/components/ui/primitives";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const profile = useProfile();

  return (
    <div className="relative z-10 flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-ink-700 bg-ink-900/60 px-4 py-6 lg:flex">
        <Link href="/" className="mb-10 px-3" aria-label="VocalIQ home">
          <Wordmark />
        </Link>
        <nav aria-label="Primary" className="flex flex-col gap-0.5">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] transition-colors",
                  active ? "bg-ink-800 text-paper" : "text-paper-mute hover:bg-ink-850 hover:text-paper",
                )}
              >
                {active && <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-brass" />}
                <Icon size={17} strokeWidth={1.6} className={active ? "text-brass" : ""} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-xl border border-ink-700 p-3 text-xs leading-relaxed text-paper-mute">
          <p className="mb-1 font-medium text-paper-dim">{profile?.displayName ? `Local profile · ${profile.displayName}` : "Local mode"}</p>
          Your data stays in this browser. No account required.
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <LiveCaptureBar />
        {/* Mobile top bar */}
        <header className="flex h-14 items-center justify-between border-b border-ink-700 px-4 lg:hidden">
          <Link href="/" aria-label="VocalIQ home">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-1">
            <Link href="/voice" aria-label="My Voice" className={cx("rounded-full p-2", isActive(pathname, "/voice") ? "text-brass" : "text-paper-mute")}>
              <UserRound size={19} strokeWidth={1.6} />
            </Link>
            <Link href="/settings" aria-label="Settings" className={cx("rounded-full p-2", isActive(pathname, "/settings") ? "text-brass" : "text-paper-mute")}>
              <Settings2 size={19} strokeWidth={1.6} />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-8 sm:px-8 sm:pt-12 lg:pb-16">{children}</main>
      </div>

      {/* Mobile bottom bar */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink-700 bg-ink-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {NAV.filter((n) => n.primary || n.href === "/progress").map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cx("flex h-16 flex-col items-center justify-center gap-1 text-[10.5px]", active ? "text-brass" : "text-paper-mute")}
            >
              <Icon size={19} strokeWidth={1.6} />
              {item.short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
