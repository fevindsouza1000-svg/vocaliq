"use client";
import Link from "next/link";
import { useCloud } from "@/hooks/useCloud";

export function AccountCard({ name }: { name?: string }) {
  const c = useCloud();
  const signedIn = !!c.session;
  return (
    <Link href="/account" className="mt-auto block rounded-xl border border-ink-700 p-3 text-xs leading-relaxed text-paper-mute hover:border-ink-500">
      <p className="mb-1 font-medium text-paper-dim">{signedIn ? (c.session!.user.email ?? "Signed in") : name ? `Local profile · ${name}` : "Local mode"}</p>
      {signedIn ? (c.status === "error" ? <span className="text-warn">Sync problem — open Account</span> : c.status === "syncing" ? "Syncing…" : "Synced to your account") : "Data stays in this browser. Sign in to back it up."}
    </Link>
  );
}
