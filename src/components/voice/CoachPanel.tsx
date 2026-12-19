"use client";
import { useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { saveCoachReply, updateProfile, useCoachReply, useProfile } from "@/hooks/useStore";
import type { AssessmentRecord } from "@/lib/assessment/types";
import { buildCoachInput } from "@/lib/coach/payload";
import { useTodayRoutine } from "@/components/routine/useTodayRoutine";
import { Button, Card, CardTitle, Notice, Pill } from "@/components/ui/primitives";
import { formatDate } from "@/components/exercises/RecentResults";

const AREA_LABEL: Record<string, string> = {
  "pitch-accuracy": "Pitch accuracy", "pitch-stability": "Stability", breath: "Breath", range: "Range", "tone-clarity": "Tone",
  vibrato: "Vibrato", intonation: "Intonation", agility: "Agility", register: "Register coordination", articulation: "Articulation", posture: "Posture & release",
};

const ERRORS: Record<string, string> = {
  not_configured: "The AI coach isn't configured on this server (missing or invalid API key). Your measured profile and routine work without it.",
  declined: "The AI coach declined this request. Your measured profile and routine are unaffected.",
  rate_limited: "Too many coach requests — please try again later.",
  upstream: "The AI service is unavailable right now. Please try again later.",
  invalid_output: "The AI reply couldn't be used. Please try again.",
};

/** Optional AI interpretation of the measured profile. Requires explicit consent. */
export function CoachPanel({ assessment }: { assessment: AssessmentRecord }) {
  const profile = useProfile();
  const today = useTodayRoutine();
  const stored = useCoachReply();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/coach")
      .then((r) => r.json())
      .then((j) => alive && setConfigured(Boolean(j.configured)))
      .catch(() => alive && setConfigured(false));
    return () => {
      alive = false;
    };
  }, []);

  const payload = useMemo(() => (profile && assessment.profile ? buildCoachInput(profile, assessment, today?.routine ?? null) : null), [profile, assessment, today]);
  const reply = stored && stored.assessmentId === assessment.id ? stored : null;

  async function ask() {
    if (!payload) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/coach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const j = await r.json();
      if (!r.ok) setError(ERRORS[j.error] ?? "Something went wrong.");
      else saveCoachReply({ assessmentId: assessment.id, createdAt: new Date().toISOString(), servedBy: j.servedBy, response: j.response });
    } catch {
      setError(ERRORS.upstream);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardTitle aside={<Pill tone={configured ? "brass" : "neutral"}>{configured === null ? "Checking…" : configured ? "Available" : "Not configured"}</Pill>}>
        <span className="inline-flex items-center gap-2">
          <Sparkles size={18} className="text-brass" /> AI coach
        </span>
      </CardTitle>
      <p className="mb-4 max-w-2xl text-sm text-paper-dim">
        An optional, AI-written interpretation of the measurements above, connecting them to your style, goals and today&apos;s routine. It only sees summarised numbers — never your recordings, your name or your video — and it can&apos;t add measurements of its own.
      </p>

      {configured === false && <Notice>{ERRORS.not_configured}</Notice>}

      {configured && profile && (
        <>
          <label className="mb-4 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 accent-[#d4a35a]" checked={!!profile.aiCoachConsent} onChange={(e) => updateProfile({ aiCoachConsent: e.target.checked })} />
            <span className="text-paper-dim">I agree to send the summarised measurements below to the AI service (Anthropic&apos;s Claude) to generate coaching text.</span>
          </label>
          <details className="mb-4 rounded-xl border border-ink-700 p-3">
            <summary className="cursor-pointer text-sm text-paper-mute">Preview exactly what will be sent</summary>
            <pre className="mt-3 max-h-72 overflow-auto font-mono text-[11px] leading-relaxed text-paper-dim">{JSON.stringify(payload, null, 2)}</pre>
          </details>
          <Button onClick={ask} disabled={!profile.aiCoachConsent || busy || !payload}>
            <Sparkles size={15} /> {busy ? "Thinking…" : reply ? "Ask again" : "Ask the coach"}
          </Button>
        </>
      )}

      {error && (
        <div className="mt-4">
          <Notice tone="warn">{error}</Notice>
        </div>
      )}

      {reply && (
        <div className="mt-6 border-t border-ink-700 pt-5">
          <p className="mb-3 text-[11px] uppercase tracking-[0.16em] text-paper-mute">AI-generated · {formatDate(reply.createdAt)} · based on your measurements</p>
          <p className="mb-5 font-display text-xl leading-snug text-paper">{reply.response.summary}</p>
          <div className="mb-5 grid gap-3 md:grid-cols-3">
            {reply.response.priorities.map((p) => (
              <div key={p.area} className="rounded-xl border border-ink-700 bg-ink-950/50 p-4 text-sm">
                <p className="mb-2 font-display text-lg text-brass">{AREA_LABEL[p.area] ?? p.area}</p>
                <p className="mb-2 text-paper-dim">{p.whyItMatters}</p>
                <p className="mb-2 text-paper-dim">{p.howToApproach}</p>
                <p className="text-paper">
                  <span className="text-paper-mute">Today: </span>
                  {p.todayTip}
                </p>
              </div>
            ))}
          </div>
          <p className="mb-2 text-sm text-paper-dim">{reply.response.routineNotes}</p>
          <p className="mb-2 text-sm text-paper-dim">{reply.response.encouragement}</p>
          {reply.response.dataCaveats && <p className="text-xs text-warn">{reply.response.dataCaveats}</p>}
        </div>
      )}
    </Card>
  );
}
