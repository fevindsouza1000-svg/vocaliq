"use client";
import { useEffect, useState } from "react";
import { Play, Square, Volume2 } from "lucide-react";
import { useMicrophone } from "@/hooks/useMicrophone";
import { addResult, useAssessments, useEquipmentCheck } from "@/hooks/useStore";
import { analysePattern, type PatternMetrics } from "@/lib/analysis/sequence";
import { assessConfidence, type Confidence } from "@/lib/analysis/confidence";
import { median } from "@/lib/analysis/stats";
import { playPattern } from "@/lib/audio/tone";
import type { Take } from "@/lib/audio/engine";
import { interpretPattern } from "@/lib/exercises/interpret";
import { newId, recordingConditions, sleep } from "@/lib/exercises/build";
import { EXERCISES } from "@/lib/exercises/catalog";
import { PATTERNS, findPattern, type Pattern } from "@/lib/exercises/patterns";
import type { PatternResult } from "@/lib/exercises/types";
import { Button, Card, CardTitle, Pill, cx } from "@/components/ui/primitives";
import { PitchCurve } from "@/components/media/visualizers";
import { centsColor } from "@/components/media/useCanvasLoop";
import { signedCents } from "@/lib/format";
import { type Mic, ConfidenceBadge, ExerciseLayout, LiveHint, MetricTile, MicGate, ObservationList, SaveBar, ScrollHere, TakePlayer } from "./parts";
import { RecentResults } from "./RecentResults";
import { useNotation } from "./useNotation";
import { useTakeRecorder } from "./useTakeRecorder";

const TEMPOS = [
  { id: 1.4, label: "Slow" },
  { id: 1, label: "Normal" },
  { id: 0.75, label: "Fast" },
];

export function PatternExercise() {
  const mic = useMicrophone("Pattern exercise");
  const [initial, setInitial] = useState<string | null>(null);
  useEffect(() => {
    // Read ?p= on the client (no server search params needed for a static page).
    const p = new URLSearchParams(window.location.search).get("p");
    if (p) queueMicrotask(() => setInitial(p));
  }, []);
  return (
    <ExerciseLayout info={EXERCISES.pattern}>
      <PatternBody key={initial ?? "default"} mic={mic} initialPattern={initial} />
      <RecentResults exercise="pattern" />
    </ExerciseLayout>
  );
}

export interface PatternBodyProps {
  mic: Mic;
  initialPattern?: string | null;
  /** Assessment mode: fixed pattern, result handed back instead of saved. */
  fixedPattern?: string;
  /** Starting note chosen by the caller (assessment picks one inside the singer's shown range). */
  startMidi?: number;
  onComplete?: (r: PatternResult | null) => void;
}

interface Outcome {
  metrics: PatternMetrics;
  confidence: Confidence;
  take: Take;
  result: PatternResult | null;
  targets: number[];
}

export function PatternBody({ mic, initialPattern, fixedPattern, startMidi: givenStart, onComplete }: PatternBodyProps) {
  const equipment = useEquipmentCheck();
  const assessments = useAssessments();
  const { a4, saMidi, sargam, short } = useNotation();
  const [patternId, setPatternId] = useState<string>(fixedPattern ?? findPattern(initialPattern)?.id ?? (sargam ? "sargam-aroha-avaroha" : "five-note-scale"));
  const pattern = findPattern(patternId) as Pattern;
  const [tempo, setTempo] = useState(1);
  const [start, setStart] = useState<number | null>(null);
  const [phase, setPhase] = useState<"idle" | "listen" | "sing">("idle");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [saved, setSaved] = useState(false);

  // Default starting note: Sa for sargam patterns, else a comfortable note from the latest assessment.
  const latest = (assessments ?? []).filter((a) => a.profile).slice(-1)[0];
  const comfortLow = latest?.profile?.comfortableRange.value?.lowMidi;
  const vowelNote = latest?.vowel ? Math.round(Math.log2(latest.vowel.metrics.meanFreq / a4) * 12 + 69) - 3 : null;
  const defaultStart = pattern.pathway === "hindustani" && saMidi !== null ? saMidi : (comfortLow ?? vowelNote ?? 55);
  const startMidi = start ?? givenStart ?? defaultStart;
  const span = Math.max(...pattern.steps);
  const targets = pattern.steps.map((s) => startMidi + s);
  const noteSec = pattern.noteSec * tempo;

  function finish(tk: Take) {
    setPhase("idle");
    const metrics = analysePattern(tk.frames, targets, a4);
    const conditions = recordingConditions(tk.samples, tk.sampleRate, mic.session?.deviceLabel ?? null, equipment);
    const clar = tk.frames.filter((f) => f.freq !== null).map((f) => f.clarity);
    const confidence = assessConfidence({ voicedSec: metrics.voicedSec, minVoicedSec: Math.min(1.5, targets.length * noteSec * 0.4), goodVoicedSec: targets.length * noteSec * 0.7, medianClarity: clar.length ? median(clar) : null, noiseFloorDbfs: conditions.noiseFloorDbfs, clippingRatio: conditions.clippingRatio });
    const result: PatternResult | null =
      confidence.level !== "insufficient" ? { id: newId(), exercise: "pattern", createdAt: new Date().toISOString(), conditions, confidence, a4, patternId, startMidi, tempo, metrics } : null;
    setOutcome({ metrics, confidence, take: tk, result, targets });
  }

  const rec = useTakeRecorder(mic.engine, { maxSec: targets.length * noteSec * 2.2 + 3, silenceStopSec: 1.5, minVoicedSec: Math.min(1, targets.length * noteSec * 0.3), onDone: finish });

  async function go() {
    setOutcome(null);
    setSaved(false);
    setPhase("listen");
    const dur = playPattern(targets, noteSec, a4);
    await sleep((dur + 0.25) * 1000); // reference and its echo are not analysed
    setPhase("sing");
    rec.start();
  }

  const busy = phase !== "idle" || rec.recording;

  return (
    <>
      <MicGate mic={mic}>
        <Card flush className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-2 text-sm text-paper-dim">
              {phase === "listen" ? (
                <Pill tone="brass">
                  <Volume2 size={12} /> Listen…
                </Pill>
              ) : rec.recording ? (
                <Pill tone="off">
                  <span className="rec-dot h-1.5 w-1.5 rounded-full bg-rec" /> Sing it back · {rec.elapsed.toFixed(1)} s
                </Pill>
              ) : (
                <span>{pattern.description}</span>
              )}
            </div>
            {rec.recording ? (
              <Button variant="secondary" onClick={rec.stop} className="h-9 px-4">
                <Square size={13} /> Stop
              </Button>
            ) : (
              <Button onClick={go} disabled={busy} className="h-9 px-4">
                <Play size={14} /> {phase === "listen" ? "Listening…" : "Hear it & sing"}
              </Button>
            )}
          </div>

          {!fixedPattern && !busy && (
            <div className="grid gap-4 border-b border-ink-700 px-5 py-4 sm:grid-cols-3 sm:px-6">
              <label className="text-xs uppercase tracking-[0.14em] text-paper-mute">
                Pattern
                <select value={patternId} onChange={(e) => (setPatternId(e.target.value), setStart(null), setOutcome(null))} className="mt-1.5 h-10 w-full rounded-xl border border-ink-600 bg-ink-850 px-3 text-sm normal-case tracking-normal text-paper focus:border-brass focus:outline-none">
                  {PATTERNS.filter((p) => p.pathway === "any" || (sargam ? true : p.pathway === "western") || p.id === patternId).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className="text-xs uppercase tracking-[0.14em] text-paper-mute">
                Starting note
                <div className="mt-1.5 flex items-center gap-2">
                  <Button variant="secondary" className="h-10 w-10 px-0" aria-label="Lower starting note" onClick={() => setStart(startMidi - 1)}>
                    −
                  </Button>
                  <span className="min-w-14 text-center font-display text-2xl normal-case tracking-normal text-paper">{short(startMidi)}</span>
                  <Button variant="secondary" className="h-10 w-10 px-0" aria-label="Raise starting note" onClick={() => setStart(startMidi + 1)}>
                    +
                  </Button>
                </div>
                <span className="mt-1 block normal-case tracking-normal text-paper-faint">Top note: {short(startMidi + span)}</span>
              </div>
              <div className="text-xs uppercase tracking-[0.14em] text-paper-mute">
                Tempo
                <div className="mt-1.5 inline-flex rounded-full border border-ink-600 p-0.5" role="radiogroup" aria-label="Tempo">
                  {TEMPOS.map((t) => (
                    <button key={t.id} role="radio" aria-checked={tempo === t.id} onClick={() => setTempo(t.id)} className={cx("h-8 rounded-full px-3 text-sm normal-case tracking-normal", tempo === t.id ? "bg-ink-700 text-paper" : "text-paper-mute hover:text-paper")}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 border-b border-ink-700 px-5 py-3 sm:px-6" aria-label="Pattern notes">
            {targets.map((t, i) => {
              const r = outcome?.metrics.notes[i];
              return (
                <span
                  key={i}
                  className={cx("rounded-lg border px-2 py-1 font-mono text-xs tabular", !r ? "border-ink-600 text-paper-dim" : r.cents === null ? "border-dashed border-off/50 text-off" : "border-ink-600")}
                  style={r && r.cents !== null ? { color: centsColor(r.cents) } : undefined}
                  title={r ? (r.cents === null ? "missed" : signedCents(r.cents)) : undefined}
                >
                  {short(t)}
                  {r && <span className="ml-1">{r.cents === null ? "✕" : signedCents(r.cents)}</span>}
                </span>
              );
            })}
          </div>

          <div className="p-4 sm:p-5">
            <PitchCurve engine={mic.engine} a4={a4} saMidi={saMidi} notation={sargam ? "sargam" : "western"} windowSec={10} className="h-52 sm:h-60" />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-paper-mute">The reference plays first; the microphone listens only when the bar turns red.</p>
              {rec.recording && <LiveHint mic={mic} />}
            </div>
          </div>
        </Card>
      </MicGate>

      {outcome && (
        <Card>
          <ScrollHere />
          <CardTitle aside={<ConfidenceBadge c={outcome.confidence} />}>Your result</CardTitle>
          {outcome.confidence.level === "insufficient" ? (
            <>
              <p className="mb-4 text-sm text-paper-dim">Not enough clear singing to score. Sing the whole pattern, a little louder, after the reference finishes.</p>
              <ConfidenceBadge c={outcome.confidence} withReasons />
            </>
          ) : (
            <>
              <div className="mb-5 grid grid-cols-3 gap-3">
                <MetricTile label="Notes hit" value={`${outcome.metrics.hits}/${outcome.metrics.total}`} sub="within half a semitone" />
                <MetricTile label="Average error" value={outcome.metrics.meanAbsCents !== null ? outcome.metrics.meanAbsCents.toFixed(0) : "—"} unit="¢" sub="on notes you sang" />
                <MetricTile label="Missed" value={String(outcome.metrics.missed)} sub={outcome.metrics.extra ? `${outcome.metrics.extra} extra` : undefined} />
              </div>
              <ObservationList items={interpretPattern(outcome.metrics, pattern.noteSec * tempo <= 0.35)} />
              <div className="mt-5">
                <ConfidenceBadge c={outcome.confidence} withReasons />
              </div>
            </>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-ink-700 pt-5">
            <TakePlayer samples={outcome.take.samples} sampleRate={outcome.take.sampleRate} />
            {outcome.result && <SaveBar saved={saved} mode={onComplete ? "continue" : "save"} onSave={() => (onComplete ? onComplete(outcome.result) : (addResult(outcome.result!), setSaved(true)))} onRetry={go} />}
            {!outcome.result && onComplete && (
              <Button variant="ghost" onClick={() => onComplete(null)}>
                Skip
              </Button>
            )}
          </div>
        </Card>
      )}
    </>
  );
}
