"use client";
import { useEffect, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { useProfile, updateProfile } from "@/hooks/useStore";
import { clearAll, KEYS, read } from "@/lib/storage/local-store";
import { PageHeader, Card, CardTitle, Button, ButtonLink, Pill, Notice, cx } from "@/components/ui/primitives";
import { Chip, toggle } from "@/components/onboarding/Choice";
import { EXPERIENCE_OPTIONS, STYLE_OPTIONS, GOAL_OPTIONS, PRACTICE_TIME_OPTIONS, type Experience } from "@/lib/profile/types";

type PermState = PermissionState | "unsupported" | "unknown";

function usePermission(name: "microphone" | "camera"): PermState {
  const [state, setState] = useState<PermState>("unknown");
  useEffect(() => {
    let status: PermissionStatus | null = null;
    const onChange = () => status && setState(status.state);
    navigator.permissions
      ?.query({ name: name as PermissionName })
      .then((s) => {
        status = s;
        setState(s.state);
        s.addEventListener("change", onChange);
      })
      .catch(() => setState("unsupported"));
    if (!navigator.permissions) queueMicrotask(() => setState("unsupported"));
    return () => status?.removeEventListener("change", onChange);
  }, [name]);
  return state;
}

export function SettingsView() {
  const profile = useProfile();
  const mic = usePermission("microphone");
  const cam = usePermission("camera");
  const [confirmDelete, setConfirmDelete] = useState(false);

  function exportData() {
    // Everything VocalIQ stores in this browser (measurements only — audio is never stored).
    const data = {
      exportedAt: new Date().toISOString(),
      profile: read(KEYS.profile),
      equipment: read(KEYS.equipment),
      results: read(KEYS.results) ?? [],
      assessments: read(KEYS.assessments) ?? [],
      practice: read(KEYS.practice) ?? [],
      coach: read(KEYS.coach),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "vocaliq-data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader eyebrow="Settings" title="Settings & privacy" />

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-5">
          {profile === null && (
            <Notice>
              No profile yet. <ButtonLink href="/onboarding" variant="ghost" className="h-auto px-1 text-brass">Set up your studio</ButtonLink>
            </Notice>
          )}
          {profile && (
            <Card>
              <CardTitle>Singer profile</CardTitle>
              <div className="grid gap-6">
                <Field label="Display name">
                  <input
                    aria-label="Display name"
                    defaultValue={profile.displayName}
                    maxLength={40}
                    onBlur={(e) => e.target.value.trim() && updateProfile({ displayName: e.target.value.trim() })}
                    className="h-11 w-full rounded-xl border border-ink-600 bg-ink-850 px-3 text-paper focus:border-brass focus:outline-none"
                  />
                </Field>
                <Field label="Experience">
                  <div className="flex flex-wrap gap-2">
                    {EXPERIENCE_OPTIONS.map((o) => (
                      <Chip key={o.value} selected={profile.experience === o.value} onClick={() => updateProfile({ experience: o.value as Experience })}>
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </Field>
                <Field label="Styles">
                  <div className="flex flex-wrap gap-2">
                    {STYLE_OPTIONS.map((o) => (
                      <Chip
                        key={o.value}
                        selected={profile.styles.includes(o.value)}
                        onClick={() => {
                          const next = toggle(profile.styles, o.value);
                          if (next.length) updateProfile({ styles: next });
                        }}
                      >
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </Field>
                <Field label="Goals">
                  <div className="flex flex-wrap gap-2">
                    {GOAL_OPTIONS.map((o) => (
                      <Chip
                        key={o.value}
                        selected={profile.goals.includes(o.value)}
                        onClick={() => {
                          const next = toggle(profile.goals, o.value);
                          if (next.length) updateProfile({ goals: next });
                        }}
                      >
                        {o.label}
                      </Chip>
                    ))}
                  </div>
                </Field>
                <Field label="Daily practice">
                  <div className="flex flex-wrap gap-2">
                    {PRACTICE_TIME_OPTIONS.map((m) => (
                      <Chip key={m} selected={profile.dailyMinutes === m} onClick={() => updateProfile({ dailyMinutes: m })}>
                        {m} min
                      </Chip>
                    ))}
                  </div>
                </Field>
                <Field label="Camera exercises">
                  <div className="flex gap-2">
                    <Chip selected={profile.cameraAnalysis} onClick={() => updateProfile({ cameraAnalysis: true })}>
                      Included
                    </Chip>
                    <Chip selected={!profile.cameraAnalysis} onClick={() => updateProfile({ cameraAnalysis: false })}>
                      Microphone only
                    </Chip>
                  </div>
                </Field>
              </div>
            </Card>
          )}

          {profile && (
            <Card>
              <CardTitle>Pitch reference</CardTitle>
              <div className="grid gap-6">
                <Field label="Default notation">
                  <div className="flex gap-2">
                    <Chip selected={profile.notation === "western"} onClick={() => updateProfile({ notation: "western" })}>
                      Western (C D E…)
                    </Chip>
                    <Chip selected={profile.notation === "sargam"} onClick={() => updateProfile({ notation: "sargam" })}>
                      Sargam (Sa Re Ga…)
                    </Chip>
                  </div>
                </Field>
                <Field label={`Concert pitch A4 = ${profile.a4} Hz`}>
                  <input aria-label="Concert pitch A4 in hertz" type="range" min={415} max={466} step={1} value={profile.a4} onChange={(e) => updateProfile({ a4: Number(e.target.value) })} className="w-full" />
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-paper-faint">
                    <span>415 (baroque)</span>
                    <button className="text-brass hover:underline" onClick={() => updateProfile({ a4: 440 })}>
                      Reset to 440
                    </button>
                    <span>466</span>
                  </div>
                </Field>
                <p className="text-sm text-paper-mute">Your Sa (tonic) is set from the Practice Studio drone panel.</p>
              </div>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <Card>
            <CardTitle>Device permissions</CardTitle>
            <PermRow label="Microphone" state={mic} />
            <PermRow label="Camera" state={cam} />
            <p className="mt-4 text-xs leading-relaxed text-paper-mute">
              VocalIQ only opens a device when you press Start, shows a red indicator while it&apos;s on, and stops it when you leave the page or switch tabs. To revoke access entirely, use your browser&apos;s site settings.
            </p>
          </Card>

          <Card>
            <CardTitle>Your data</CardTitle>
            <ul className="mb-5 space-y-2 text-sm leading-relaxed text-paper-dim">
              <li>· Stored in this browser. If you sign in (optional), it&apos;s also backed up to your account — see Privacy.</li>
              <li>· Audio and video are analysed live on your device and are not recorded.</li>
              <li>· Future recording &amp; cloud sync will be strictly opt-in.</li>
              <li>· The optional AI coach receives summarised measurements only — never audio, video or your name — and only after you tick the consent box on My Voice.</li>
            </ul>
            <div className="flex flex-col gap-2">
              <Button variant="secondary" onClick={exportData}>
                <Download size={15} /> Export my data (JSON)
              </Button>
              {!confirmDelete ? (
                <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                  <Trash2 size={15} /> Delete all local data
                </Button>
              ) : (
                <div className="rounded-xl border border-off/40 p-3">
                  <p className="mb-3 text-sm text-paper">This permanently removes your profile, assessments, results, practice history and coach replies from this browser.</p>
                  <div className="flex gap-2">
                    <Button
                      variant="danger"
                      className="flex-1"
                      onClick={() => {
                        clearAll();
                        setConfirmDelete(false);
                      }}
                    >
                      Delete
                    </Button>
                    <Button variant="ghost" className="flex-1" onClick={() => setConfirmDelete(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs uppercase tracking-[0.16em] text-paper-mute">{label}</p>
      {children}
    </div>
  );
}

function PermRow({ label, state }: { label: string; state: PermState }) {
  const tone = state === "granted" ? "tune" : state === "denied" ? "off" : "neutral";
  const text = { granted: "Allowed", denied: "Blocked", prompt: "Will ask", unsupported: "Ask on use", unknown: "…" }[state];
  return (
    <div className={cx("flex items-center justify-between border-b border-ink-700/70 py-2.5 last:border-0")}>
      <span className="text-sm text-paper-dim">{label}</span>
      <Pill tone={tone}>{text}</Pill>
    </div>
  );
}
