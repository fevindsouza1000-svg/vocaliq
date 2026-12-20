"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, RefreshCw, Trash2 } from "lucide-react";
import { cloud } from "@/lib/cloud/client";
import { CONSENT_VERSION } from "@/lib/cloud/merge";
import { deleteAccount, syncNow } from "@/lib/cloud/sync";
import { useCloud } from "@/hooks/useCloud";
import { Button, Card, CardTitle, Notice, Pill, cx } from "@/components/ui/primitives";
import { formatDate } from "@/components/exercises/RecentResults";

const input = "h-11 w-full rounded-xl border border-ink-600 bg-ink-850 px-3 text-paper placeholder:text-paper-faint focus:border-brass focus:outline-none";

export function AccountView() {
  const c = useCloud();
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    const sb = cloud();
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!c.configured)
    return (
      <Notice>
        Accounts aren&apos;t set up on this server yet. VocalIQ works fully without one — your data stays in this browser.
      </Notice>
    );
  if (recovery && c.session) return <NewPassword onDone={() => setRecovery(false)} />;
  return c.session ? <SignedIn /> : <SignedOut />;
}

function SignedOut() {
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "neutral" | "warn" | "off"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const sb = cloud();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    const redirect = `${window.location.origin}/account`;
    try {
      if (mode === "in") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) setMsg({ tone: "off", text: error.message });
      } else if (mode === "up") {
        if (!consent) return setMsg({ tone: "warn", text: "Please tick the consent box to create an account." });
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirect, data: { consent_version: CONSENT_VERSION, consented_at: new Date().toISOString() } } });
        if (error) setMsg({ tone: "off", text: error.message });
        else if (!data.session) setMsg({ tone: "neutral", text: "Check your email and click the confirmation link, then sign in here." });
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect });
        setMsg(error ? { tone: "off", text: error.message } : { tone: "neutral", text: "If that email has an account, a reset link is on its way." });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
      <Card>
        <div className="mb-6 inline-flex rounded-full border border-ink-600 p-0.5" role="tablist">
          {(["in", "up"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => (setMode(m), setMsg(null))} className={cx("h-9 rounded-full px-4 text-sm", mode === m ? "bg-ink-700 text-paper" : "text-paper-mute hover:text-paper")}>
              {m === "in" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="flex max-w-md flex-col gap-4">
          <label className="text-sm text-paper-dim">
            Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={cx(input, "mt-1.5")} />
          </label>
          {mode !== "reset" && (
            <label className="text-sm text-paper-dim">
              Password
              <input type="password" required minLength={8} autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={cx(input, "mt-1.5")} />
              {mode === "up" && <span className="mt-1 block text-xs text-paper-mute">At least 8 characters.</span>}
            </label>
          )}
          {mode === "up" && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-600 p-3 text-sm text-paper-dim">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 accent-[#d4a35a]" />
              <span>
                I agree that VocalIQ stores my profile, assessments, exercise results and practice history (never audio or video) in my account, and may use them — including in combined, anonymised analysis — to improve VocalIQ. I can delete my account and data at any time. <Link href="/privacy" className="text-brass underline">Privacy details</Link>
              </span>
            </label>
          )}
          {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy || (mode === "up" && !consent)}>
              {busy ? "Please wait…" : mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Send reset link"}
            </Button>
            {mode === "in" && (
              <button type="button" onClick={() => (setMode("reset"), setMsg(null))} className="text-sm text-paper-mute hover:text-paper">
                Forgot password?
              </button>
            )}
            {mode === "reset" && (
              <button type="button" onClick={() => (setMode("in"), setMsg(null))} className="text-sm text-paper-mute hover:text-paper">
                Back to sign in
              </button>
            )}
          </div>
        </form>
      </Card>
      <Card className="h-fit">
        <h3 className="mb-2 font-display text-xl">Why sign in?</h3>
        <ul className="space-y-1.5 text-sm text-paper-dim">
          <li>· Your profile, results and progress are backed up.</li>
          <li>· Use VocalIQ on another phone or laptop.</li>
          <li>· Help improve VocalIQ for every singer.</li>
        </ul>
        <p className="mt-4 text-xs text-paper-mute">Without an account, everything keeps working and stays in this browser only.</p>
      </Card>
    </div>
  );
}

function SignedIn() {
  const c = useCloud();
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardTitle aside={<Pill tone={c.status === "error" ? "off" : c.status === "synced" ? "tune" : "neutral"}>{c.status === "syncing" ? "Syncing…" : c.status === "synced" ? "Synced" : c.status === "error" ? "Sync problem" : "Signed in"}</Pill>}>Your account</CardTitle>
        <dl className="mb-5 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-paper-mute">Email</dt>
            <dd className="truncate text-paper">{c.session?.user.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-paper-mute">Last synced</dt>
            <dd className="text-paper">{c.lastSync ? formatDate(c.lastSync) : "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-paper-mute">Data consent given</dt>
            <dd className="text-paper">{c.consentedAt ? formatDate(c.consentedAt) : "—"}</dd>
          </div>
        </dl>
        {c.error && (
          <div className="mb-4">
            <Notice tone="warn">{c.error}</Notice>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => void syncNow()}>
            <RefreshCw size={15} /> Sync now
          </Button>
          <Button variant="ghost" onClick={() => void cloud()?.auth.signOut()}>
            <LogOut size={15} /> Sign out
          </Button>
        </div>
        <p className="mt-4 text-xs text-paper-mute">Changes sync automatically a few seconds after you make them. Signing out keeps a copy in this browser.</p>
      </Card>
      <Card>
        <CardTitle>Delete account</CardTitle>
        <p className="mb-4 text-sm text-paper-dim">Permanently deletes your account and everything stored in it. The copy in this browser stays until you clear it in Settings.</p>
        {!confirm ? (
          <Button variant="danger" onClick={() => setConfirm(true)}>
            <Trash2 size={15} /> Delete my account and cloud data
          </Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="danger"
              onClick={async () => {
                const e = await deleteAccount();
                setErr(e);
              }}
            >
              Yes, delete permanently
            </Button>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
          </div>
        )}
        {err && (
          <div className="mt-3">
            <Notice tone="off">{err}</Notice>
          </div>
        )}
      </Card>
    </div>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Card>
      <CardTitle>Choose a new password</CardTitle>
      <form
        className="flex max-w-md flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const { error } = (await cloud()?.auth.updateUser({ password: pw })) ?? { error: null };
          if (error) setMsg(error.message);
          else onDone();
        }}
      >
        <input type="password" required minLength={8} autoComplete="new-password" aria-label="New password" value={pw} onChange={(e) => setPw(e.target.value)} className={input} />
        {msg && <Notice tone="off">{msg}</Notice>}
        <Button type="submit">Save password</Button>
      </form>
    </Card>
  );
}
