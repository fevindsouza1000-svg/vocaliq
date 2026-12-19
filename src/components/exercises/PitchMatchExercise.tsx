"use client";
import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { useMicrophone } from "@/hooks/useMicrophone";
import { addResult, useEquipmentCheck } from "@/hooks/useStore";
import { analyseTrial, summariseMatch, type MatchSummary, type TrialMetrics } from "@/lib/analysis/match";
import { assessConfidence, type Confidence } from "@/lib/analysis/confidence";
import { medianFreq, type PitchFrame } from "@/lib/audio/pitch";
import { freqToMidi } from "@/lib/audio/notes";
import { playReferenceNote } from "@/lib/audio/tone";
import { median } from "@/lib/analysis/stats";
import { interpretMatch } from "@/lib/exercises/interpret";
import { recordingConditions, joinSamples, newId, sleep } from "@/lib/exercises/build";
import { EXERCISES } from "@/lib/exercises/catalog";
import type { PitchMatchResult } from "@/lib/exercises/types";
import { Button, Card, CardTitle, Notice, cx } from "@/components/ui/primitives";
import { PitchCurve } from "@/components/media/visualizers";
import { centsColor } from "@/components/media/useCanvasLoop";
import { signedCents } from "@/lib/format";
import { type Mic, ScrollHere, LiveHint, ConfidenceBadge, ExerciseLayout, MetricTile, MicGate, ObservationList, SaveBar, TakePlayer } from "./parts";
import { RecentResults } from "./RecentResults";
import { useNotation } from "./useNotation";

const REF_SEC = 1.2;
const REF_TAIL_SEC = 0.25; // ignore the room's echo of the reference
const SING_SEC = 2.6;
const CALIBRATE_SEC = 2.5;
/** Western pattern around the singer's comfortable note (semitones). */
const WESTERN_PATTERN = [0, 2, 4, 5, -2];
/** Sargam pattern from Sa: S R G m P. */
const SARGAM_PATTERN = [0, 2, 4, 5, 7];

type Phase = { kind: "idle" } | { kind: "calibrate" } | { kind: "ref"; i: number } | { kind: "sing"; i: number; until: number } | { kind: "done" };

interface Outcome {
  trials: TrialMetrics[];
  summary: MatchSummary | null;
  confidence: Confidence;
  samples: Float32Array;
  sampleRate: number;
  result: PitchMatchResult | null;
}

export function PitchMatchExercise() {
  const mic = useMicrophone("Pitch matching exercise");
  return (
    <ExerciseLayout info={EXERCISES["pitch-match"]}>
      <PitchMatchBody mic={mic} />
      <RecentResults exercise="pitch-match" />
    </ExerciseLayout>
  );
}

export interface PitchMatchBodyProps {
  mic: Mic;
  /** Assessment mode: called with the result (or null if unusable) instead of saving to history. */
  onComplete?: (result: PitchMatchResult | null) => void;
}

export function PitchMatchBody({ mic, onComplete }: PitchMatchBodyProps) {
  const equipment = useEquipmentCheck();
  const { a4, saMidi, sargam, label, short } = useNotation();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [targets, setTargets] = useState<number[]>([]);
  const [trials, setTrials] = useState<TrialMetrics[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const run = useRef(0);

  // Abort if the microphone stops (e.g. tab hidden).
  useEffect(() => {
    if (mic.status !== "live") {
      run.current++;
      queueMicrotask(() => setPhase((p) => (p.kind === "done" ? p : { kind: "idle" })));
    }
  }, [mic.status]);

  async function capture(seconds: number): Promise<{ frames: PitchFrame[]; samples: Float32Array; startT: number } | null> {
    const engine = mic.engine;
    if (!engine) return null;
    engine.beginTake(seconds + 1);
    await sleep(seconds * 1000);
    const tk = engine.endTake();
    return tk ? { frames: tk.frames, samples: tk.samples, startT: tk.startT } : null;
  }

  async function start() {
    const id = ++run.current;
    const alive = () => run.current === id && mic.engine !== null;
    setOutcome(null);
    setSaved(false);
    setTrials([]);
    setNotice(null);

    let tgts: number[];
    if (sargam && saMidi !== null) {
      tgts = SARGAM_PATTERN.map((s) => saMidi + s);
    } else {
      setPhase({ kind: "calibrate" });
      const cal = await capture(CALIBRATE_SEC);
      if (!alive() || !cal) return;
      const f = medianFreq(cal.frames);
      const voiced = cal.frames.filter((x) => x.freq !== null).length;
      if (!f || voiced < 60) {
        setNotice("We couldn't hear a clear, steady note. Sing a relaxed “ah” at a comfortable pitch, a little louder, and try again.");
        setPhase({ kind: "idle" });
        return;
      }
      const centre = Math.round(freqToMidi(f, a4));
      tgts = WESTERN_PATTERN.map((s) => centre + s);
    }
    setTargets(tgts);

    const done: TrialMetrics[] = [];
    const parts: Float32Array[] = [];
    const voicedClarity: number[] = [];
    let sr = mic.engine?.sampleRate ?? 48000;
    for (let i = 0; i < tgts.length; i++) {
      if (!alive()) return;
      setPhase({ kind: "ref", i });
      playReferenceNote(tgts[i], REF_SEC, a4);
      await sleep((REF_SEC + REF_TAIL_SEC) * 1000);
      if (!alive()) return;
      setPhase({ kind: "sing", i, until: performance.now() + SING_SEC * 1000 });
      const tk = await capture(SING_SEC);
      if (!alive() || !tk) return;
      sr = mic.engine?.sampleRate ?? sr;
      const m = analyseTrial(tk.frames, tgts[i], tk.startT, a4);
      done.push(m);
      parts.push(tk.samples);
      tk.frames.forEach((f) => f.freq !== null && voicedClarity.push(f.clarity));
      setTrials([...done]);
      await sleep(350);
    }

    const samples = joinSamples(parts, sr);
    const summary = summariseMatch(done);
    const conditions = recordingConditions(samples, sr, mic.session?.deviceLabel ?? null, equipment);
    const confidence = assessConfidence({
      voicedSec: done.filter((t) => t.scored).reduce((n, t) => n + t.voicedSec, 0),
      minVoicedSec: 1.5,
      goodVoicedSec: 6,
      medianClarity: voicedClarity.length ? median(voicedClarity) : null,
      noiseFloorDbfs: conditions.noiseFloorDbfs,
      clippingRatio: conditions.clippingRatio,
    });
    const result: PitchMatchResult | null =
      summary && confidence.level !== "insufficient"
        ? { id: newId(), exercise: "pitch-match", createdAt: new Date().toISOString(), conditions, confidence, a4, summary, trials: done }
        : null;
    setOutcome({ trials: done, summary, confidence, samples, sampleRate: sr, result });
    setPhase({ kind: "done" });
  }

  function cancel() {
    run.current++;
    mic.engine?.endTake();
    setPhase({ kind: "idle" });
  }

  const running = phase.kind === "calibrate" || phase.kind === "ref" || phase.kind === "sing";
  const current = phase.kind === "ref" || phase.kind === "sing" ? targets[phase.i] : null;

  return (
    <>
      <MicGate mic={mic}>
        <Card flush className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700 px-5 py-4 sm:px-6">
            <StatusLine phase={phase} total={targets.length || 5} />
            {running ? (
              <Button variant="secondary" onClick={cancel} className="h-9 px-4">
                <Square size={13} /> Cancel
              </Button>
            ) : (
              <Button onClick={start} className="h-9 px-4">
                <Play size={14} /> {phase.kind === "done" ? "Run again" : "Start"}
              </Button>
            )}
          </div>

          <div className="grid gap-0 lg:grid-cols-[260px_1fr]">
            <div className="flex flex-col justify-center gap-2 border-b border-ink-700 p-6 lg:border-b-0 lg:border-r">
              <p className="text-[11px] uppercase tracking-[0.18em] text-paper-mute">{phase.kind === "calibrate" ? "Sing any comfortable note" : "Target"}</p>
              <p className="font-display text-6xl leading-none text-paper">{current !== null ? short(current) : phase.kind === "calibrate" ? "ah…" : "—"}</p>
              {current !== null && <p className="font-mono text-xs text-paper-mute">{label(current)}</p>}
              {phase.kind === "sing" && <Countdown until={phase.until} total={SING_SEC} />}
              {phase.kind === "ref" && <p className="text-sm text-brass">Listen…</p>}
            </div>
            <div className="min-w-0 p-4 sm:p-5">
              <PitchCurve engine={mic.engine} a4={a4} saMidi={saMidi} notation={sargam ? "sargam" : "western"} targetMidi={current} className="h-56 sm:h-64" />
            </div>
          </div>

          {running && (
            <div className="border-t border-ink-700 px-5 py-3 sm:px-6">
              <LiveHint mic={mic} />
            </div>
          )}
          {trials.length > 0 && (
            <div className="flex flex-wrap gap-2 border-t border-ink-700 px-5 py-4 sm:px-6">
              {trials.map((t, i) => (
                <TrialChip key={i} t={t} name={short(t.targetMidi)} />
              ))}
            </div>
          )}
        </Card>
        {notice && <Notice tone="warn">{notice}</Notice>}
        {!sargam && phase.kind === "idle" && !outcome && (
          <p className="text-xs text-paper-mute">The reference plays through your speakers; the microphone is ignored while it plays, so headphones are optional here.</p>
        )}
      </MicGate>

      {outcome && <MatchResults outcome={outcome} saved={saved} mode={onComplete ? "continue" : "save"} onSave={() => (onComplete ? onComplete(outcome.result) : outcome.result && (addResult(outcome.result), setSaved(true)))} onRetry={start} />}
    </>
  );
}

function StatusLine({ phase, total }: { phase: Phase; total: number }) {
  const text =
    phase.kind === "idle"
      ? "Five notes. About two minutes."
      : phase.kind === "calibrate"
        ? "Finding your comfortable pitch…"
        : phase.kind === "ref"
          ? `Note ${phase.i + 1} of ${total} — listen`
          : phase.kind === "sing"
            ? `Note ${phase.i + 1} of ${total} — sing`
            : "Complete";
  return (
    <div className="flex items-center gap-2.5 text-sm text-paper-dim">
      {phase.kind === "sing" || phase.kind === "calibrate" ? <span className="rec-dot h-2 w-2 rounded-full bg-rec" /> : null}
      {text}
    </div>
  );
}

function Countdown({ until, total }: { until: number; total: number }) {
  const [left, setLeft] = useState(total);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setLeft(Math.max(0, (until - performance.now()) / 1000));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [until]);
  return (
    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-ink-700" role="progressbar" aria-label="Time left to sing" aria-valuenow={Math.round(left * 10) / 10}>
      <div className="h-full bg-rec" style={{ width: `${(left / total) * 100}%` }} />
    </div>
  );
}

function TrialChip({ t, name }: { t: TrialMetrics; name: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs tabular", t.scored ? "border-ink-600" : "border-dashed border-ink-600 text-paper-faint")}>
      <span className="text-paper-dim">{name}</span>
      {t.scored ? (
        <span style={{ color: centsColor(t.meanCents!) }}>
          {signedCents(t.meanCents!)}
        </span>
      ) : (
        <span>no clear pitch</span>
      )}
    </span>
  );
}

function MatchResults({ outcome, saved, mode, onSave, onRetry }: { outcome: Outcome; saved: boolean; mode: "save" | "continue"; onSave: () => void; onRetry: () => void }) {
  const { summary, confidence } = outcome;
  return (
    <Card>
      <ScrollHere />
      <CardTitle aside={<ConfidenceBadge c={confidence} />}>Your result</CardTitle>
      {!summary || confidence.level === "insufficient" ? (
        <>
          <p className="mb-4 text-sm text-paper-dim">There wasn&apos;t enough clear singing to measure. Sing each note for the full time, at a comfortable volume, close to the microphone.</p>
          <ConfidenceBadge c={confidence} withReasons />
          <div className="mt-5">
            <Button variant="secondary" onClick={onRetry}>
              Try again
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <MetricTile label="Average error" value={summary.meanAbsCents.toFixed(0)} unit="¢" sub="once settled" />
            <MetricTile label="Within ±25¢" value={summary.withinTolPct.toFixed(0)} unit="%" />
            <MetricTile label="Tendency" value={summary.tendency === "none" ? "—" : summary.tendency} sub={`average ${signedCents(summary.meanSignedCents)}`} />
            <MetricTile label="Settling" value={summary.medianSettleSec !== null ? summary.medianSettleSec.toFixed(2) : "—"} unit={summary.medianSettleSec !== null ? "s" : undefined} sub="median, from when you start singing" />
          </div>
          <ObservationList items={interpretMatch(summary)} />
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
