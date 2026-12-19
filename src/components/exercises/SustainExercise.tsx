"use client";
import { useState } from "react";
import { Circle, Square, Target, X } from "lucide-react";
import { useMicrophone, useEngineSnapshot } from "@/hooks/useMicrophone";
import { addResult, useEquipmentCheck } from "@/hooks/useStore";
import { analyseSustain, SUSTAIN_MIN_SEC, type SustainMetrics } from "@/lib/analysis/sustain";
import { assessConfidence, type Confidence } from "@/lib/analysis/confidence";
import { freqToMidi } from "@/lib/audio/notes";
import { playReferenceNote } from "@/lib/audio/tone";
import type { Take } from "@/lib/audio/engine";
import type { PitchFrame } from "@/lib/audio/pitch";
import { interpretSustain, interpretTone, TONE_CAVEAT } from "@/lib/exercises/interpret";
import { analyseTone, RING_FLOOR_DB, type ToneMetrics } from "@/lib/analysis/tone";
import { newId, recordingConditions } from "@/lib/exercises/build";
import { EXERCISES } from "@/lib/exercises/catalog";
import type { SustainResult } from "@/lib/exercises/types";
import { Button, Card, CardTitle, Pill } from "@/components/ui/primitives";
import { PianoStrip, PitchCurve } from "@/components/media/visualizers";
import { signed, signedCents } from "@/lib/format";
import { type Mic, ScrollHere, LiveHint, ConfidenceBadge, ExerciseLayout, MetricTile, MicGate, ObservationList, SaveBar, TakeContour, TakePlayer } from "./parts";
import { RecentResults } from "./RecentResults";
import { useNotation } from "./useNotation";
import { useTakeRecorder } from "./useTakeRecorder";

const MAX_SEC = 20;

interface Outcome {
  metrics: SustainMetrics | null;
  tone: ToneMetrics | null;
  confidence: Confidence;
  frames: PitchFrame[];
  samples: Float32Array;
  sampleRate: number;
  result: SustainResult | null;
}

export function SustainExercise() {
  const mic = useMicrophone("Sustained-note exercise");
  return (
    <ExerciseLayout info={EXERCISES.sustain}>
      <SustainBody mic={mic} />
      <RecentResults exercise="sustain" />
    </ExerciseLayout>
  );
}

export interface SustainBodyProps {
  mic: Mic;
  /** Assessment mode: called with the result (or null if unusable) instead of saving to history. */
  onComplete?: (result: SustainResult | null) => void;
  /** Fixed target note (assessment); hides the target chooser. */
  fixedTarget?: number | null;
  maxSec?: number;
}

export function SustainBody({ mic, onComplete, fixedTarget, maxSec = MAX_SEC }: SustainBodyProps) {
  const snap = useEngineSnapshot(mic.engine, 10);
  const equipment = useEquipmentCheck();
  const { a4, saMidi, sargam, label } = useNotation();
  const [target, setTarget] = useState<number | null | undefined>(undefined);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [saved, setSaved] = useState(false);
  // Default target: Sa for sargam users, otherwise none until chosen.
  const effectiveTarget = fixedTarget !== undefined ? fixedTarget : target === undefined ? (sargam ? saMidi : null) : target;

  function finish(tk: Take) {
    const metrics = analyseSustain(tk.frames, { targetMidi: effectiveTarget, a4 });
    const tone = metrics ? analyseTone(tk.samples, tk.sampleRate, tk.frames, { startT: tk.startT, from: metrics.coreStart, to: metrics.coreEnd }) : null;
    const conditions = recordingConditions(tk.samples, tk.sampleRate, mic.session?.deviceLabel ?? null, equipment);
    const confidence = assessConfidence({
      voicedSec: metrics?.phonationSec ?? 0,
      minVoicedSec: SUSTAIN_MIN_SEC,
      goodVoicedSec: 4,
      medianClarity: metrics?.medianClarity ?? null,
      noiseFloorDbfs: conditions.noiseFloorDbfs,
      clippingRatio: conditions.clippingRatio,
    });
    const result: SustainResult | null =
      metrics && confidence.level !== "insufficient" ? { id: newId(), exercise: "sustain", createdAt: new Date().toISOString(), conditions, confidence, a4, metrics, tone } : null;
    setOutcome({ metrics, tone, confidence, frames: tk.frames, samples: tk.samples, sampleRate: tk.sampleRate, result });
  }

  const rec = useTakeRecorder(mic.engine, { maxSec, silenceStopSec: 1.2, minVoicedSec: 1, onDone: finish });

  function begin() {
    setOutcome(null);
    setSaved(false);
    if (effectiveTarget != null) {
      playReferenceNote(effectiveTarget, 1.2, a4);
      // Start after the reference (and its echo) so it isn't measured.
      setTimeout(rec.start, 1450);
    } else rec.start();
  }

  const singing = snap?.smoothedFreq ?? null;

  return (
    <>
      <MicGate mic={mic}>
        <Card flush className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3 text-sm text-paper-dim">
              {rec.recording ? (
                <>
                  <span className="rec-dot h-2 w-2 rounded-full bg-rec" /> Recording ·{" "}
                  <span className="font-mono tabular text-paper">
                    {rec.elapsed.toFixed(1)} / {maxSec} s
                  </span>
                </>
              ) : (
                <>
                  <Target size={15} className="text-brass" />
                  Target: <span className="text-paper">{effectiveTarget != null ? label(effectiveTarget) : "none — stability & vibrato only"}</span>
                </>
              )}
            </div>
            {rec.recording ? (
              <Button variant="secondary" onClick={rec.stop} className="h-9 px-4">
                <Square size={13} /> Stop
              </Button>
            ) : (
              <Button onClick={begin} className="h-9 px-4">
                <Circle size={13} className="fill-current" /> {effectiveTarget != null ? "Hear note & record" : "Record"}
              </Button>
            )}
          </div>
          <div className="p-4 sm:p-5">
            <PitchCurve engine={mic.engine} a4={a4} saMidi={saMidi} notation={sargam ? "sargam" : "western"} targetMidi={effectiveTarget} windowSec={12} className="h-56 sm:h-64" />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-paper-mute">Recording stops automatically about a second after you stop singing.</p>
              <LiveHint mic={mic} />
            </div>
          </div>
          {!rec.recording && fixedTarget === undefined && (
            <div className="border-t border-ink-700 p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs text-paper-mute">Choose a target:</span>
                <Button variant="secondary" className="h-8 px-3 text-xs" disabled={!singing} onClick={() => singing && setTarget(Math.round(freqToMidi(singing, a4)))}>
                  Use the note I&apos;m singing
                </Button>
                {saMidi !== null && (
                  <Button variant="secondary" className="h-8 px-3 text-xs" onClick={() => setTarget(saMidi)}>
                    My Sa
                  </Button>
                )}
                <Button variant="ghost" className="h-8 px-3 text-xs" onClick={() => setTarget(null)}>
                  <X size={12} /> No target
                </Button>
              </div>
              <PianoStrip
                from={sargam && saMidi !== null ? Math.floor((saMidi - 7) / 12) * 12 : 48}
                to={(sargam && saMidi !== null ? Math.floor((saMidi - 7) / 12) * 12 : 48) + 24}
                activeMidi={effectiveTarget}
                onKey={(m) => {
                  setTarget(m);
                  playReferenceNote(m, 1.2, a4);
                }}
              />
            </div>
          )}
        </Card>
      </MicGate>

      {outcome && <SustainResults outcome={outcome} saved={saved} a4={a4} mode={onComplete ? "continue" : "save"} onSave={() => (onComplete ? onComplete(outcome.result) : outcome.result && (addResult(outcome.result), setSaved(true)))} onRetry={begin} />}
    </>
  );
}

function SustainResults({ outcome, saved, a4, mode, onSave, onRetry }: { outcome: Outcome; saved: boolean; a4: number; mode: "save" | "continue"; onSave: () => void; onRetry: () => void }) {
  const { metrics: m, confidence } = outcome;
  return (
    <Card>
      <ScrollHere />
      <CardTitle aside={<ConfidenceBadge c={confidence} />}>Your result</CardTitle>
      {!m || confidence.level === "insufficient" ? (
        <>
          <p className="mb-4 text-sm text-paper-dim">We need at least {SUSTAIN_MIN_SEC} s of continuous, clearly pitched singing. Hold a single comfortable note on “ah”.</p>
          <ConfidenceBadge c={confidence} withReasons />
          <div className="mt-5 flex gap-3">
            <TakePlayer samples={outcome.samples} sampleRate={outcome.sampleRate} />
            <Button variant="secondary" onClick={onRetry}>
              Try again
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            <MetricTile label="Held for" value={m.phonationSec.toFixed(1)} unit="s" sub={`around ${m.nearestNote}`} />
            <MetricTile label="Pitch wander" value={`±${m.stabilityCents.toFixed(0)}`} unit="¢" sub="slow drift around your line" />
            <MetricTile label="Drift" value={signed(m.driftCentsPerSec, 1)} unit="¢/s" />
            {m.vibrato.detected ? (
              <MetricTile label="Vibrato" value={m.vibrato.rateHz!.toFixed(1)} unit="Hz" sub={`±${m.vibrato.extentCents!.toFixed(0)}¢ · ${m.vibrato.cycles} cycles`} />
            ) : (
              <MetricTile label="Vibrato" value="—" sub="none detected" />
            )}
          </div>
          {m.meanOffsetCents !== null && (
            <div className="mb-5">
              <Pill tone={Math.abs(m.meanOffsetCents) <= 15 ? "tune" : Math.abs(m.meanOffsetCents) <= 30 ? "warn" : "off"}>
                {signedCents(m.meanOffsetCents)} from target on average
              </Pill>
            </div>
          )}
          <div className="mb-5 rounded-xl border border-ink-700 bg-ink-950/50 p-3">
            <TakeContour frames={outcome.frames} targetMidi={m.targetMidi} a4={a4} />
          </div>
          <ObservationList items={interpretSustain(m)} />
          {outcome.tone && <ToneSection t={outcome.tone} />}
          <div className="mt-5">
            <ConfidenceBadge c={confidence} withReasons />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-ink-700 pt-5">
            <TakePlayer samples={outcome.samples} sampleRate={outcome.sampleRate} />
            <SaveBar saved={saved} mode={mode} onSave={onSave} onRetry={onRetry} />
          </div>
        </>
      )}
    </Card>
  );
}

function ToneSection({ t }: { t: ToneMetrics }) {
  return (
    <section className="mt-8 border-t border-ink-700 pt-6" aria-labelledby="tone-h">
      <h3 id="tone-h" className="mb-1 font-display text-xl text-paper">
        Tone
      </h3>
      <p className="mb-4 text-xs text-paper-mute">Acoustic indicators from the steady part of your note — not a diagnosis.</p>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <MetricTile label="Harmonicity" value={t.hnrDb.toFixed(0)} unit="dB" sub="higher = clearer tone" />
        <MetricTile label="H1–H2" value={t.h1h2Db.toFixed(1)} unit="dB" sub="breathy ↑ · pressed ↓" />
        {t.ringDb < RING_FLOOR_DB ? (
          <MetricTile label="Ring (2–4 kHz)" value="—" sub="no measurable energy" />
        ) : (
          <MetricTile label="Ring (2–4 kHz)" value={t.ringDb.toFixed(0)} unit="dB" sub="vs lower spectrum" />
        )}
        <MetricTile label="Brightness" value={(t.brightnessHz / 1000).toFixed(2)} unit="kHz" sub="spectral centroid" />
      </div>
      <ObservationList items={interpretTone(t)} />
      <p className="mt-4 rounded-xl border border-ink-600 p-3 text-xs text-paper-mute">{TONE_CAVEAT}</p>
    </section>
  );
}
