"use client";
import type { ReactNode } from "react";
import type { AssessmentRecord } from "@/lib/assessment/types";
import type { ProfileItem, VocalProfile } from "@/lib/assessment/profile";
import { Card, CardTitle, Pill } from "@/components/ui/primitives";
import { ConfidenceBadge } from "@/components/exercises/parts";
import { PianoStrip } from "@/components/media/visualizers";
import { useNotation } from "@/components/exercises/useNotation";
import { formatDate } from "@/components/exercises/RecentResults";

function Item<T>({ title, item, children }: { title: string; item: ProfileItem<T>; children?: (v: T) => ReactNode }) {
  return (
    <div className="flex flex-col rounded-2xl border border-ink-700 bg-ink-900/80 p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <h3 className="font-display text-xl text-paper">{title}</h3>
        <ConfidenceBadge c={{ level: item.confidence, reasons: [] }} />
      </div>
      <div className="flex-1">{item.value !== null && children ? children(item.value) : <p className="text-sm text-paper-mute">Not enough data.</p>}</div>
      <p className="mt-3 text-xs leading-relaxed text-paper-mute">{item.evidence}</p>
    </div>
  );
}

const Big = ({ children, unit }: { children: ReactNode; unit?: string }) => (
  <p className="font-display text-4xl leading-none text-paper tabular">
    {children}
    {unit && <span className="ml-1 font-sans text-sm text-paper-mute">{unit}</span>}
  </p>
);

export function ProfileView({ assessment }: { assessment: AssessmentRecord }) {
  const p = assessment.profile as VocalProfile;
  const { short, label } = useNotation();
  const name = (m: number) => short(Math.round(m));
  const obs = p.observedRange.value;
  const com = p.comfortableRange.value;
  const kbFrom = obs ? Math.floor((Math.round(obs.lowMidi) - 2) / 12) * 12 : 36;
  const kbTo = obs ? Math.max(kbFrom + 24, Math.ceil((Math.round(obs.highMidi) + 2) / 12) * 12) : 72;

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-paper-mute">
        From your assessment on {formatDate(assessment.completedAt ?? assessment.startedAt)}
        {assessment.micLabel ? ` · ${assessment.micLabel}` : ""}
        {assessment.noiseFloorDbfs != null ? ` · room ${assessment.noiseFloorDbfs} dBFS` : ""}
        {assessment.skipped.length ? ` · ${assessment.skipped.length} step(s) skipped` : ""}
      </p>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle aside={<Pill tone="tune">{p.strengths.length}</Pill>}>Strengths</CardTitle>
          {p.strengths.length ? (
            <ul className="space-y-2.5 text-sm leading-relaxed text-paper-dim">
              {p.strengths.map((s) => (
                <li key={s.area} className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-tune" aria-hidden />
                  {s.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-paper-mute">No clear strengths stood out in the measured areas yet — that often changes after a few weeks of practice.</p>
          )}
        </Card>
        <Card>
          <CardTitle aside={<Pill tone="warn">{p.focusAreas.length}</Pill>}>Focus areas</CardTitle>
          {p.focusAreas.length ? (
            <ol className="space-y-2.5 text-sm leading-relaxed text-paper-dim">
              {p.focusAreas.map((f, i) => (
                <li key={f.area} className="flex gap-3">
                  <span className="font-mono text-xs text-warn tabular">{i + 1}</span>
                  {f.text}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-paper-mute">Nothing measured needs urgent attention. Your routine will focus on maintenance and your goals.</p>
          )}
        </Card>
      </div>

      <Card>
        <CardTitle aside={<ConfidenceBadge c={{ level: p.observedRange.confidence, reasons: [] }} />}>Range</CardTitle>
        {obs ? (
          <>
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-paper-mute">Observed range</p>
                <p className="mt-1 font-display text-3xl text-paper">
                  {name(obs.lowMidi)} – {name(obs.highMidi)}
                </p>
                <p className="text-xs text-paper-mute">{Math.round(obs.highMidi - obs.lowMidi)} semitones reached</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-paper-mute">Comfortable range (estimate)</p>
                {com ? (
                  <>
                    <p className="mt-1 font-display text-3xl text-brass">
                      {name(com.lowMidi)} – {name(com.highMidi)}
                    </p>
                    <p className="text-xs text-paper-mute">
                      <ConfidenceBadge c={{ level: p.comfortableRange.confidence, reasons: [] }} />
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-paper-mute">{p.comfortableRange.evidence}</p>
                )}
              </div>
            </div>
            <PianoStrip from={kbFrom} to={kbTo} highlight={com ? [com.lowMidi, com.highMidi] : [Math.round(obs.lowMidi), Math.round(obs.highMidi)]} activeMidi={p.speakingPitch.value ? Math.round(p.speakingPitch.value.midi) : null} />
            <p className="mt-3 text-xs text-paper-mute">
              Tinted keys: {com ? "comfortable range" : "observed range"}. {p.speakingPitch.value ? `Brass key: your typical speaking pitch (${label(Math.round(p.speakingPitch.value.midi))}).` : ""} VocalIQ doesn&apos;t assign voice types from one session.
            </p>
          </>
        ) : (
          <p className="text-sm text-paper-mute">{p.observedRange.evidence}</p>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Item title="Pitch accuracy" item={p.pitchAccuracy}>
          {(v) => (
            <>
              <Big unit="¢ avg error">{v.meanAbsCents.toFixed(0)}</Big>
              <p className="mt-2 text-sm text-paper-dim">
                {v.withinTolPct.toFixed(0)}% within ±25¢{v.tendency !== "none" ? ` · tends ${v.tendency}` : ""}
              </p>
            </>
          )}
        </Item>
        <Item title="Pitch stability" item={p.pitchStability}>
          {(v) => <Big unit="¢ wander">±{v.cents.toFixed(0)}</Big>}
        </Item>
        <Item title="Intonation in song" item={p.intonation}>
          {(v) => (
            <>
              <Big unit="¢ from nearest note">{v.medianAbsDeviationCents.toFixed(0)}</Big>
              <p className="mt-2 text-sm text-paper-dim">±{v.withinNoteSdCents.toFixed(0)}¢ within notes · {v.heldNotes} held notes</p>
            </>
          )}
        </Item>
        <Item title="Vibrato" item={p.vibrato}>
          {(v) => (v.detected ? <Big unit={`Hz · ±${v.extentCents!.toFixed(0)}¢`}>{v.rateHz!.toFixed(1)}</Big> : <p className="text-sm text-paper-dim">Straight tone — no regular vibrato detected.</p>)}
        </Item>
        <Item title="Tone indicators" item={p.tone}>
          {(v) => (
            <dl className="grid grid-cols-2 gap-2 font-mono text-sm tabular">
              <dt className="text-paper-mute">Harmonicity</dt>
              <dd className="text-paper">{v.hnrDb.toFixed(0)} dB</dd>
              <dt className="text-paper-mute">H1–H2</dt>
              <dd className="text-paper">{v.h1h2Db.toFixed(1)} dB</dd>
              <dt className="text-paper-mute">Brightness</dt>
              <dd className="text-paper">{(v.brightnessHz / 1000).toFixed(2)} kHz</dd>
            </dl>
          )}
        </Item>
        <Item title="Breath indicators" item={p.breath}>
          {(v) => (
            <>
              <Big unit="s comfortable hold">{v.phonationSec.toFixed(1)}</Big>
              {v.levelSdDb !== null && <p className="mt-2 text-sm text-paper-dim">Loudness steadiness ±{v.levelSdDb.toFixed(1)} dB</p>}
            </>
          )}
        </Item>
        <Item title="Agility" item={p.agility}>
          {(v) => (
            <>
              <Big unit="% of notes hit">{Math.round(v.hitRate * 100)}</Big>
              {v.meanAbsCents !== null && <p className="mt-2 text-sm text-paper-dim">Average error {v.meanAbsCents.toFixed(0)}¢ on notes sung</p>}
            </>
          )}
        </Item>
        <Item title="Register transitions" item={p.registerTransitions} />
        {p.visibleTechnique ? (
          <Item title="Visible technique" item={p.visibleTechnique}>
            {(v) => (
              <ul className="space-y-1.5 text-sm text-paper-dim">
                {v.observations.map((o) => (
                  <li key={o.text} className="flex gap-2">
                    <span className={o.tone === "good" ? "text-tune" : o.tone === "focus" ? "text-warn" : "text-paper-mute"}>·</span>
                    {o.text}
                  </li>
                ))}
              </ul>
            )}
          </Item>
        ) : (
          <div className="flex flex-col rounded-2xl border border-dashed border-ink-600 p-5">
            <h3 className="mb-2 font-display text-xl text-paper-dim">Visible technique</h3>
            <p className="text-sm text-paper-mute">Mouth, jaw and posture observations come from the optional camera step.</p>
          </div>
        )}
      </div>
    </div>
  );
}
