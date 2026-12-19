"use client";
import { Mic, Square } from "lucide-react";
import { useMicrophone, useEngineSnapshot } from "@/hooks/useMicrophone";
import { nearestNote, swaraFor, midiToFreq, freqToMidi } from "@/lib/audio/notes";
import { Button, Card, Pill, cx } from "@/components/ui/primitives";
import { PitchCurve, LevelMeter, PianoStrip } from "@/components/media/visualizers";
import { PermissionError } from "@/components/media/PermissionError";
import { centsColor } from "@/components/media/useCanvasLoop";
import { LiveHint } from "@/components/exercises/parts";
import { playReferenceNote } from "@/lib/audio/tone";

interface Props {
  a4: number;
  notation: "western" | "sargam";
  saMidi: number | null;
}

/**
 * Live pitch display. Every number shown here comes from the detector for
 * the current frame; when no reliable pitch is detected we show a dash.
 */
export function LiveTuner({ a4, notation, saMidi }: Props) {
  const mic = useMicrophone("Practice Studio — live pitch");
  const snap = useEngineSnapshot(mic.engine, 20);
  const f = snap?.smoothedFreq ?? null;
  const note = f ? nearestNote(f, a4) : null;
  const swara = f && saMidi != null ? swaraFor(f, midiToFreq(saMidi, a4)) : null;
  const useSargam = notation === "sargam" && saMidi != null;
  const cents = useSargam ? swara?.cents ?? null : note?.cents ?? null;
  const live = mic.status === "live";

  // Keyboard range follows the user's tonic when relevant.
  const kbFrom = useSargam ? Math.floor((saMidi! - 7) / 12) * 12 : 48;

  return (
    <Card flush className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-2xl">Live pitch</h2>
          {live ? (
            <Pill tone="off">
              <span className="rec-dot h-1.5 w-1.5 rounded-full bg-rec" /> Listening
            </Pill>
          ) : (
            <Pill>Mic off</Pill>
          )}
        </div>
        {live ? (
          <Button variant="secondary" onClick={mic.stop} className="h-9 px-4">
            <Square size={13} /> Stop
          </Button>
        ) : (
          <Button onClick={mic.start} disabled={mic.status === "starting"} className="h-9 px-4">
            <Mic size={15} /> {mic.status === "starting" ? "Waiting…" : "Start listening"}
          </Button>
        )}
      </div>

      <div className="grid lg:grid-cols-[300px_1fr]">
        {/* Readout */}
        <div className="flex flex-col justify-between gap-6 border-b border-ink-700 p-6 lg:border-b-0 lg:border-r">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-paper-mute">{useSargam ? "Swara" : "Note"}</p>
            <div className="mt-2 flex h-24 items-end gap-2" aria-live="polite">
              {useSargam && swara ? (
                <>
                  <span className="font-display text-8xl leading-none text-paper">{swara.name}</span>
                  <span className="mb-2 text-sm text-paper-mute">
                    {swara.variant !== "shuddha" && <span className="block text-brass">{swara.variant}</span>}
                    {swara.saptak}
                  </span>
                </>
              ) : note ? (
                <span className="font-display text-8xl leading-none text-paper">
                  {note.name.replace(/-?\d+$/, "")}
                  <span className="text-4xl text-paper-mute">{note.name.match(/-?\d+$/)?.[0]}</span>
                </span>
              ) : (
                <span className="font-display text-8xl leading-none text-paper-faint">—</span>
              )}
            </div>
          </div>

          <CentsMeter cents={cents} />

          <dl className="grid grid-cols-2 gap-4 font-mono text-xs tabular">
            <div>
              <dt className="text-paper-faint">Frequency</dt>
              <dd className="mt-1 text-sm text-paper">{f ? `${f.toFixed(1)} Hz` : "—"}</dd>
            </div>
            <div>
              <dt className="text-paper-faint">Clarity</dt>
              <dd className="mt-1 text-sm text-paper">{snap ? snap.frame.clarity.toFixed(2) : "—"}</dd>
            </div>
            {useSargam && note && (
              <div>
                <dt className="text-paper-faint">Western</dt>
                <dd className="mt-1 text-sm text-paper">{note.name}</dd>
              </div>
            )}
          </dl>
          <LevelMeter engine={mic.engine} />
        </div>

        {/* Curve */}
        <div className="relative min-w-0 p-4 sm:p-5">
          <PitchCurve engine={mic.engine} a4={a4} saMidi={saMidi} notation={useSargam ? "sargam" : "western"} />
          {!live && (
            <div className="absolute inset-0 flex items-center justify-center p-6">
              <p className="max-w-xs text-center text-sm text-paper-mute">
                Press <span className="text-paper">Start listening</span> and sing a steady note. Only frames with a clearly detected pitch are drawn.
              </p>
            </div>
          )}
        </div>
      </div>

      {live && (
        <div className="border-t border-ink-700 px-5 py-3 sm:px-6">
          <LiveHint mic={mic} />
        </div>
      )}
      {mic.error && (
        <div className="px-6 pb-6">
          <PermissionError kind="microphone" error={mic.error} />
        </div>
      )}

      <div className="border-t border-ink-700 p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs text-paper-mute">Tap a key to hear a reference note{live ? " — use headphones to avoid it being detected as your voice" : ""}.</p>
        </div>
        <PianoStrip from={kbFrom} to={kbFrom + 24} activeMidi={f ? Math.round(freqToMidi(f, a4)) : null} onKey={(m) => playReferenceNote(m, 1.6, a4)} />
      </div>
    </Card>
  );
}

function CentsMeter({ cents }: { cents: number | null }) {
  const c = cents === null ? null : Math.max(-50, Math.min(50, cents));
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-[0.18em] text-paper-mute">Deviation</span>
        <span className="font-mono text-sm tabular" style={{ color: cents === null ? undefined : centsColor(cents) }}>
          {cents === null ? "—" : `${cents > 0 ? "+" : ""}${cents.toFixed(0)}¢`}
        </span>
      </div>
      <div className="relative h-8">
        <div className="absolute inset-x-0 top-1/2 h-px bg-ink-600" />
        {[-50, -25, 0, 25, 50].map((t) => (
          <div key={t} className={cx("absolute top-1/2 w-px -translate-y-1/2", t === 0 ? "h-6 bg-paper-mute" : "h-3 bg-ink-500")} style={{ left: `${(t + 50)}%` }} />
        ))}
        <div className="absolute inset-y-0 left-[35%] right-[35%] rounded bg-tune/5" />
        {c !== null && (
          <div
            className="absolute top-1/2 h-7 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-75"
            style={{ left: `${c + 50}%`, background: centsColor(c) }}
          />
        )}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-paper-faint">
        <span>flat</span>
        <span>sharp</span>
      </div>
    </div>
  );
}
