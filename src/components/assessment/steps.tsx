"use client";
/** Assessment-only steps: room noise, speaking voice, song. */
import { useState } from "react";
import { Circle, Square, Waves } from "lucide-react";
import { analyseSpeech, READING_PASSAGE, SPEECH_MIN_VOICED_SEC, type SpeechMetrics } from "@/lib/analysis/speech";
import { analyseSong, SONG_MIN_VOICED_SEC, type SongMetrics } from "@/lib/analysis/song";
import { assessConfidence, type Confidence } from "@/lib/analysis/confidence";
import { median } from "@/lib/analysis/stats";
import { clippingRatio } from "@/lib/audio/level";
import { measureNoiseFloor } from "@/lib/audio/noise";
import type { Take } from "@/lib/audio/engine";
import { Button, Card, CardTitle, Pill } from "@/components/ui/primitives";
import { PitchCurve } from "@/components/media/visualizers";
import { LevelMeter } from "@/components/media/visualizers";
import { ConfidenceBadge, MetricTile, TakeContour, TakePlayer, ScrollHere, LiveHint, type Mic } from "@/components/exercises/parts";
import { useTakeRecorder } from "@/components/exercises/useTakeRecorder";
import { useNotation } from "@/components/exercises/useNotation";

/* ------------------------------- Room noise ------------------------------ */

export function RoomStep({ mic, previous, onDone }: { mic: Mic; previous: number | null; onDone: (r: { dbfs: number; noiseClass: "quiet" | "moderate" | "noisy" }) => void }) {
  const [left, setLeft] = useState<number | null>(null);
  const [result, setResult] = useState<{ dbfs: number; noiseClass: "quiet" | "moderate" | "noisy" } | null>(null);
  async function measure() {
    if (!mic.engine) return;
    setLeft(3);
    const r = await measureNoiseFloor(mic.engine, 3, setLeft);
    setLeft(null);
    if (r) setResult(r);
  }
  return (
    <Card>
      <CardTitle>Room check</CardTitle>
      <p className="mb-5 max-w-xl text-sm text-paper-dim">Stay silent for three seconds while we listen to the background. This sets the confidence of every measurement that follows.</p>
      <LevelMeter engine={mic.engine} className="mb-5" />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant={result ? "secondary" : "primary"} onClick={measure} disabled={left !== null}>
          <Waves size={16} /> {left !== null ? `Stay quiet… ${left}` : result ? "Measure again" : "Measure room noise"}
        </Button>
        {result && (
          <>
            <Pill tone={result.noiseClass === "quiet" ? "tune" : result.noiseClass === "moderate" ? "warn" : "off"}>
              {result.dbfs} dBFS · {result.noiseClass === "quiet" ? "quiet room" : result.noiseClass === "moderate" ? "some background noise" : "noisy — results will be less reliable"}
            </Pill>
            <Button onClick={() => onDone(result)}>Continue</Button>
          </>
        )}
      </div>
      {previous !== null && !result && <p className="mt-3 text-xs text-paper-mute">Last measurement: {previous} dBFS. Rooms change, so we measure again.</p>}
    </Card>
  );
}

/* ----------------------------- Speaking voice ---------------------------- */

export function SpeakingStep({ mic, noiseFloorDbfs, onComplete }: { mic: Mic; noiseFloorDbfs: number | null; onComplete: (r: { metrics: SpeechMetrics; confidence: Confidence } | null) => void }) {
  const { a4, label } = useNotation();
  const [out, setOut] = useState<{ metrics: SpeechMetrics | null; confidence: Confidence; take: Take } | null>(null);
  const rec = useTakeRecorder(mic.engine, {
    maxSec: 30,
    silenceStopSec: 2.5,
    minVoicedSec: 3,
    onDone: (tk) => {
      const metrics = analyseSpeech(tk.frames, a4);
      const clar = tk.frames.filter((f) => f.freq !== null).map((f) => f.clarity);
      const confidence = assessConfidence({ voicedSec: metrics?.voicedSec ?? 0, minVoicedSec: SPEECH_MIN_VOICED_SEC, goodVoicedSec: 5, medianClarity: clar.length ? median(clar) : null, noiseFloorDbfs, clippingRatio: clippingRatio(tk.samples) });
      setOut({ metrics, confidence, take: tk });
    },
  });
  return (
    <Card>
      <CardTitle>Speaking voice</CardTitle>
      <p className="mb-4 text-sm text-paper-dim">Read this aloud in your normal speaking voice, at a relaxed pace.</p>
      <blockquote className="mb-5 rounded-xl border border-ink-700 bg-ink-950/50 p-5 font-display text-xl leading-relaxed text-paper">{READING_PASSAGE}</blockquote>
      <RecordBar recording={rec.recording} elapsed={rec.elapsed} max={30} onStart={() => (setOut(null), rec.start())} onStop={rec.stop} label="Record reading" />
      {rec.recording && <PitchCurve engine={mic.engine} a4={a4} windowSec={10} className="mt-4 h-40" />}
      {rec.recording && (
        <div className="mt-3">
          <LiveHint mic={mic} />
        </div>
      )}
      {out && (
        <div className="mt-6 border-t border-ink-700 pt-5">
          <ScrollHere />
          {out.metrics && out.confidence.level !== "insufficient" ? (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3">
                <MetricTile label="Typical speaking pitch" value={label(Math.round(out.metrics.medianMidi)).split(" · ")[0]} sub={`${out.metrics.medianFreq.toFixed(0)} Hz`} />
                <MetricTile label="Speaking spread" value={`${label(Math.round(out.metrics.lowMidi)).split(" · ")[0]}–${label(Math.round(out.metrics.highMidi)).split(" · ")[0]}`} sub="10th–90th percentile" />
              </div>
              <ConfidenceBadge c={out.confidence} withReasons />
              <div className="mt-5 flex flex-wrap gap-3">
                <TakePlayer samples={out.take.samples} sampleRate={out.take.sampleRate} />
                <Button onClick={() => onComplete({ metrics: out.metrics!, confidence: out.confidence })}>Use this & continue</Button>
              </div>
            </>
          ) : (
            <>
              <p className="mb-3 text-sm text-paper-dim">We didn&apos;t capture enough clear voice. Read the whole passage a little closer to the microphone.</p>
              <ConfidenceBadge c={out.confidence} withReasons />
            </>
          )}
        </div>
      )}
    </Card>
  );
}

/* ---------------------------------- Song --------------------------------- */

export function SongStep({ mic, noiseFloorDbfs, onComplete }: { mic: Mic; noiseFloorDbfs: number | null; onComplete: (r: { metrics: SongMetrics; confidence: Confidence } | null) => void }) {
  const { a4, saMidi, sargam } = useNotation();
  const [out, setOut] = useState<{ metrics: SongMetrics | null; confidence: Confidence; take: Take } | null>(null);
  const rec = useTakeRecorder(mic.engine, {
    maxSec: 75,
    silenceStopSec: 4,
    minVoicedSec: 8,
    onDone: (tk) => {
      const metrics = analyseSong(tk.frames, { a4, saMidi: sargam ? saMidi : null });
      const clar = tk.frames.filter((f) => f.freq !== null).map((f) => f.clarity);
      const confidence = assessConfidence({ voicedSec: metrics?.voicedSec ?? 0, minVoicedSec: SONG_MIN_VOICED_SEC, goodVoicedSec: 20, medianClarity: clar.length ? median(clar) : null, noiseFloorDbfs, clippingRatio: clippingRatio(tk.samples) });
      setOut({ metrics, confidence, take: tk });
    },
  });
  return (
    <Card>
      <CardTitle>Short song</CardTitle>
      <p className="mb-5 max-w-xl text-sm text-paper-dim">
        Sing 30–60 seconds of a song you know well, without accompaniment (or with it in headphones only). We&apos;ll look at how centred and steady your held notes are.
        {sargam ? " Notes are compared with your Sa." : ""}
      </p>
      <RecordBar recording={rec.recording} elapsed={rec.elapsed} max={75} onStart={() => (setOut(null), rec.start())} onStop={rec.stop} label="Record song" />
      {rec.recording && <PitchCurve engine={mic.engine} a4={a4} saMidi={saMidi} notation={sargam ? "sargam" : "western"} windowSec={12} className="mt-4 h-48" />}
      {rec.recording && (
        <div className="mt-3">
          <LiveHint mic={mic} />
        </div>
      )}
      {out && (
        <div className="mt-6 border-t border-ink-700 pt-5">
          <ScrollHere />
          {out.metrics && out.confidence.level !== "insufficient" ? (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                <MetricTile label="Held notes" value={String(out.metrics.heldNotes)} />
                <MetricTile label="Centring" value={out.metrics.medianAbsDeviationCents.toFixed(0)} unit="¢" sub="median distance from nearest note" />
                <MetricTile label="Steadiness" value={`±${out.metrics.withinNoteSdCents.toFixed(0)}`} unit="¢" sub="within held notes" />
              </div>
              <div className="mb-4 rounded-xl border border-ink-700 bg-ink-950/50 p-3">
                <TakeContour frames={out.take.frames} a4={a4} />
              </div>
              <p className="mb-4 text-xs text-paper-mute">Without the melody we can&apos;t tell whether you sang the right notes — only how centred they were. Expressive bends, blue notes and shruti count as deviation here.</p>
              <ConfidenceBadge c={out.confidence} withReasons />
              <div className="mt-5 flex flex-wrap gap-3">
                <TakePlayer samples={out.take.samples} sampleRate={out.take.sampleRate} />
                <Button onClick={() => onComplete({ metrics: out.metrics!, confidence: out.confidence })}>Use this & continue</Button>
              </div>
            </>
          ) : (
            <>
              <p className="mb-3 text-sm text-paper-dim">We need at least {SONG_MIN_VOICED_SEC} s of singing with a few held notes. Try a slower song or phrase.</p>
              <ConfidenceBadge c={out.confidence} withReasons />
            </>
          )}
        </div>
      )}
    </Card>
  );
}

function RecordBar({ recording, elapsed, max, onStart, onStop, label }: { recording: boolean; elapsed: number; max: number; onStart: () => void; onStop: () => void; label: string }) {
  return recording ? (
    <div className="flex items-center gap-4">
      <Button variant="secondary" onClick={onStop}>
        <Square size={13} /> Stop
      </Button>
      <span className="flex items-center gap-2 text-sm text-paper-dim">
        <span className="rec-dot h-2 w-2 rounded-full bg-rec" /> Recording ·{" "}
        <span className="font-mono tabular text-paper">
          {elapsed.toFixed(1)} / {max} s
        </span>
      </span>
    </div>
  ) : (
    <Button onClick={onStart}>
      <Circle size={13} className="fill-current" /> {label}
    </Button>
  );
}
