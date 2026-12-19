"use client";
import { useState } from "react";
import { Circle, Square } from "lucide-react";
import { useMicrophone } from "@/hooks/useMicrophone";
import { addResult, useEquipmentCheck } from "@/hooks/useStore";
import { analyseRange, RANGE_MIN_USABLE_SEC, type RangeMetrics } from "@/lib/analysis/range";
import { assessConfidence, type Confidence } from "@/lib/analysis/confidence";
import { median } from "@/lib/analysis/stats";
import type { Take } from "@/lib/audio/engine";
import type { PitchFrame } from "@/lib/audio/pitch";
import { interpretRange } from "@/lib/exercises/interpret";
import { newId, recordingConditions } from "@/lib/exercises/build";
import { EXERCISES } from "@/lib/exercises/catalog";
import type { RangeResult } from "@/lib/exercises/types";
import { Button, Card, CardTitle } from "@/components/ui/primitives";
import { PianoStrip, PitchCurve } from "@/components/media/visualizers";
import { type Mic, ScrollHere, LiveHint, ConfidenceBadge, ExerciseLayout, MetricTile, MicGate, ObservationList, SaveBar, TakeContour, TakePlayer } from "./parts";
import { RecentResults } from "./RecentResults";
import { useNotation } from "./useNotation";
import { useTakeRecorder } from "./useTakeRecorder";

const MAX_SEC = 25;

interface Outcome {
  metrics: RangeMetrics | null;
  confidence: Confidence;
  frames: PitchFrame[];
  samples: Float32Array;
  sampleRate: number;
  result: RangeResult | null;
}

export function RangeExercise() {
  const mic = useMicrophone("Range glide exercise");
  return (
    <ExerciseLayout info={EXERCISES.range}>
      <RangeBody mic={mic} />
      <RecentResults exercise="range" />
    </ExerciseLayout>
  );
}

export interface RangeBodyProps {
  mic: Mic;
  /** Assessment mode: called with the result (or null if unusable) instead of saving to history. */
  onComplete?: (result: RangeResult | null) => void;
}

export function RangeBody({ mic, onComplete }: RangeBodyProps) {
  const equipment = useEquipmentCheck();
  const { a4, saMidi, sargam, label } = useNotation();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [saved, setSaved] = useState(false);

  function finish(tk: Take) {
    const metrics = analyseRange(tk.frames, a4);
    const conditions = recordingConditions(tk.samples, tk.sampleRate, mic.session?.deviceLabel ?? null, equipment);
    const clar = tk.frames.filter((f) => f.freq !== null).map((f) => f.clarity);
    const confidence = assessConfidence({
      voicedSec: metrics?.usableSec ?? 0,
      minVoicedSec: RANGE_MIN_USABLE_SEC,
      goodVoicedSec: 5,
      medianClarity: clar.length ? median(clar) : null,
      noiseFloorDbfs: conditions.noiseFloorDbfs,
      clippingRatio: conditions.clippingRatio,
    });
    const result: RangeResult | null =
      metrics && confidence.level !== "insufficient" ? { id: newId(), exercise: "range", createdAt: new Date().toISOString(), conditions, confidence, a4, metrics } : null;
    setOutcome({ metrics, confidence, frames: tk.frames, samples: tk.samples, sampleRate: tk.sampleRate, result });
  }

  const rec = useTakeRecorder(mic.engine, { maxSec: MAX_SEC, silenceStopSec: 1.8, minVoicedSec: 2, onDone: finish });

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
                    {rec.elapsed.toFixed(1)} / {MAX_SEC} s
                  </span>
                </>
              ) : (
                "Middle → lowest → highest, gently."
              )}
            </div>
            {rec.recording ? (
              <Button variant="secondary" onClick={rec.stop} className="h-9 px-4">
                <Square size={13} /> Stop
              </Button>
            ) : (
              <Button
                onClick={() => {
                  setOutcome(null);
                  setSaved(false);
                  rec.start();
                }}
                className="h-9 px-4"
              >
                <Circle size={13} className="fill-current" /> Record glide
              </Button>
            )}
          </div>
          <div className="p-4 sm:p-5">
            <PitchCurve engine={mic.engine} a4={a4} saMidi={saMidi} notation={sargam ? "sargam" : "western"} windowSec={12} className="h-56 sm:h-64" />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-paper-mute">Stops automatically when you finish, or after {MAX_SEC} s.</p>
              <LiveHint mic={mic} />
            </div>
          </div>
        </Card>
      </MicGate>

      {outcome && (
        <Card>
          <ScrollHere />
          <CardTitle aside={<ConfidenceBadge c={outcome.confidence} />}>Observed range</CardTitle>
          {!outcome.metrics || outcome.confidence.level === "insufficient" ? (
            <>
              <p className="mb-4 text-sm text-paper-dim">Not enough clear, sustained pitch to measure a range. Glide slowly and keep the sound going.</p>
              <ConfidenceBadge c={outcome.confidence} withReasons />
              <div className="mt-5">
                <TakePlayer samples={outcome.samples} sampleRate={outcome.sampleRate} />
              </div>
            </>
          ) : (
            <RangeDetails outcome={outcome} metrics={outcome.metrics} a4={a4} label={label} saved={saved} mode={onComplete ? "continue" : "save"} onSave={() => (onComplete ? onComplete(outcome.result) : outcome.result && (addResult(outcome.result), setSaved(true)))} onRetry={() => (setOutcome(null), rec.start())} />
          )}
        </Card>
      )}
    </>
  );
}

function RangeDetails({ outcome, metrics: r, a4, label, saved, mode, onSave, onRetry }: { outcome: Outcome; metrics: RangeMetrics; a4: number; label: (m: number) => string; saved: boolean; mode: "save" | "continue"; onSave: () => void; onRetry: () => void }) {
  const lo = Math.round(r.lowMidi);
  const hi = Math.round(r.highMidi);
  const from = Math.floor((lo - 2) / 12) * 12;
  const to = Math.max(from + 24, Math.ceil((hi + 2) / 12) * 12);
  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricTile label="Lowest" value={label(lo).split(" · ")[0]} sub={`${label(lo)} · ${r.lowFreq.toFixed(0)} Hz`} />
        <MetricTile label="Highest" value={label(hi).split(" · ")[0]} sub={`${label(hi)} · ${r.highFreq.toFixed(0)} Hz`} />
        <MetricTile label="Span" value={Math.round(r.spanSemitones).toString()} unit="semitones" sub={`${(r.spanSemitones / 12).toFixed(1)} octaves`} />
      </div>
      <PianoStrip from={from} to={to} highlight={[lo, hi]} className="mb-5" />
      <div className="mb-5 rounded-xl border border-ink-700 bg-ink-950/50 p-3">
        <TakeContour frames={outcome.frames} a4={a4} />
      </div>
      <ObservationList items={interpretRange(r)} />
      <div className="mt-5">
        <ConfidenceBadge c={outcome.confidence} withReasons />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-ink-700 pt-5">
        <TakePlayer samples={outcome.samples} sampleRate={outcome.sampleRate} />
        <SaveBar saved={saved} mode={mode} onSave={onSave} onRetry={onRetry} />
      </div>
    </>
  );
}
