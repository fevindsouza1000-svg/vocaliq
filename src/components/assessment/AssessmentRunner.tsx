"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, SkipForward } from "lucide-react";
import { useMicrophone } from "@/hooks/useMicrophone";
import { addResult, saveAssessment, saveEquipmentCheck, useEquipmentCheck, useProfile } from "@/hooks/useStore";
import { buildProfile } from "@/lib/assessment/profile";
import { acrossRangeTargets } from "@/lib/assessment/plan-notes";
import type { AssessmentRecord, AssessmentStepId } from "@/lib/assessment/types";
import { newId } from "@/lib/exercises/build";
import { DEFAULT_A4 } from "@/lib/audio/notes";
import { Button, Card, Eyebrow, cx } from "@/components/ui/primitives";
import { MicGate } from "@/components/exercises/parts";
import { PitchMatchBody } from "@/components/exercises/PitchMatchExercise";
import { SustainBody } from "@/components/exercises/SustainExercise";
import { RangeBody } from "@/components/exercises/RangeExercise";
import { PatternBody } from "@/components/exercises/PatternExercise";
import { useNotation } from "@/components/exercises/useNotation";
import { RoomStep, SongStep, SpeakingStep } from "./steps";
import { VisualExercise } from "@/components/camera/VisualExercise";
import { SAFETY_NOTE } from "@/lib/exercises/catalog";

interface FlowStep {
  id: AssessmentStepId;
  title: string;
  why: string;
}

const FLOW: FlowStep[] = [
  { id: "intro", title: "Before you start", why: "" },
  { id: "room", title: "Room check", why: "Background noise lowers the reliability of every measurement." },
  { id: "speaking", title: "Speaking voice", why: "Where your speaking voice sits helps interpret your singing range." },
  { id: "vowel", title: "Sustained vowel", why: "A comfortable held note shows stability, vibrato, tone and breath indicators." },
  { id: "match", title: "Pitch matching", why: "How accurately and quickly you land on a reference note." },
  { id: "range", title: "Range glide", why: "The lowest and highest pitches you can currently produce." },
  { id: "notes", title: "Held notes across your range", why: "Accuracy and steadiness at low, middle and high points — the basis for your comfortable range." },
  { id: "agility", title: "Quick five-note run", why: "How cleanly you move between notes at speed — a basic agility measure (notes hit within half a semitone)." },
  { id: "visual", title: "Mouth & posture (camera)", why: "Visible mouth shapes, jaw movement, head steadiness and shoulders while you sing five vowels. Optional." },
  { id: "song", title: "Short song", why: "How centred and steady your notes are in real music." },
  { id: "done", title: "Your profile", why: "" },
];

function emptyRecord(a4: number, saMidi: number | null, notation: "western" | "sargam"): AssessmentRecord {
  return {
    // id and startedAt are assigned when the singer begins (not during render).
    id: "", startedAt: "", completedAt: null, a4, saMidi, notation,
    micLabel: null, noiseFloorDbfs: null, noiseClass: null,
    speech: null, vowel: null, match: null, range: null, notes: [], agility: null, song: null, skipped: [], profile: null,
  };
}

export function AssessmentRunner() {
  const router = useRouter();
  const mic = useMicrophone("Vocal assessment");
  const profile = useProfile();
  const equipment = useEquipmentCheck();
  const { label } = useNotation();
  const [rec, setRec] = useState<AssessmentRecord | null>(null);
  const [step, setStep] = useState(0);
  const [noteIdx, setNoteIdx] = useState(0);

  const record = rec ?? emptyRecord(profile?.a4 ?? DEFAULT_A4, profile?.saMidi ?? null, profile?.notation ?? "western");
  const current = FLOW[step];
  const targets = useMemo(() => acrossRangeTargets(record), [record]);

  function update(patch: Partial<AssessmentRecord>) {
    setRec({ ...record, micLabel: record.micLabel ?? mic.session?.deviceLabel ?? null, ...patch });
  }
  function next(patch: Partial<AssessmentRecord> = {}) {
    const merged: AssessmentRecord = { ...record, micLabel: record.micLabel ?? mic.session?.deviceLabel ?? null, ...patch };
    if (!merged.id) {
      merged.id = newId();
      merged.startedAt = new Date().toISOString();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    let to = step + 1;
    // Camera step only for singers who opted into camera analysis.
    if (FLOW[to]?.id === "visual" && !profile?.cameraAnalysis) {
      merged.skipped = [...merged.skipped, "visual"];
      to++;
    }
    if (FLOW[to]?.id === "done") return finish(merged);
    // The microphone isn't needed during the camera step: turn it off.
    if (FLOW[to]?.id === "visual") mic.stop();
    setRec(merged);
    setStep(to);
  }
  function skip() {
    next({ skipped: [...record.skipped, current.id] });
  }

  function finish(r: AssessmentRecord) {
    const done: AssessmentRecord = { ...r, completedAt: new Date().toISOString() };
    done.profile = buildProfile(done, profile?.goals ?? []);
    saveAssessment(done);
    // Main exercise results also join the practice history.
    [done.vowel, done.match, done.range, done.agility].forEach((x) => x && addResult(x));
    setRec(done);
    setStep(FLOW.length - 1);
    mic.stop();
  }

  if (profile === null) {
    return (
      <Card>
        <p className="mb-4 text-paper-dim">Set up your singer profile first — the assessment uses your style, goals and Sa.</p>
        <Link href="/onboarding" className="text-brass hover:underline">
          Set up your studio
        </Link>
      </Card>
    );
  }

  const noise = record.noiseFloorDbfs;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
      {/* Progress rail */}
      <nav aria-label="Assessment steps" className="min-w-0 lg:sticky lg:top-6 lg:h-fit">
        <ol className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:gap-0.5 lg:overflow-visible">
          {FLOW.map((f, i) => {
            const state = i < step ? (record.skipped.includes(f.id) ? "skipped" : "done") : i === step ? "current" : "todo";
            return (
              <li key={f.id} className={cx("flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm", state === "current" ? "bg-ink-800 text-paper" : state === "todo" ? "text-paper-faint" : "text-paper-mute")}>
                <span
                  className={cx(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-mono",
                    state === "done" ? "border-tune/40 bg-tune/10 text-tune" : state === "current" ? "border-brass text-brass" : "border-ink-600",
                  )}
                >
                  {state === "done" ? <Check size={11} /> : state === "skipped" ? "–" : i}
                </span>
                <span className="whitespace-nowrap lg:whitespace-normal">{f.title}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="flex min-w-0 flex-col gap-5">
        {current.id !== "intro" && current.id !== "done" && (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <Eyebrow className="mb-2">
                Step {step} of {FLOW.length - 2}
              </Eyebrow>
              <p className="max-w-xl text-sm text-paper-mute">{current.why}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" className="h-9 px-3 text-xs" onClick={skip}>
                <SkipForward size={13} /> Skip step
              </Button>
              <Button variant="ghost" className="h-9 px-3 text-xs" onClick={() => finish(record)}>
                Finish now
              </Button>
            </div>
          </div>
        )}

        {current.id === "intro" && (
          <Card>
            <h2 className="mb-3 font-display text-3xl">About 15–20 minutes, at your own pace.</h2>
            <ul className="mb-5 space-y-2 text-sm leading-relaxed text-paper-dim">
              <li>· Seven short steps (eight with the optional camera step). Each explains what it measures; any step can be skipped.</li>
              <li>· Use a quiet room. Headphones help when references play, but aren&apos;t required.</li>
              <li>· Sing at a comfortable volume. Never push for high or low notes.</li>
              <li>· Audio is analysed on this device. Only measurements are saved.</li>
            </ul>
            <p className="mb-6 rounded-xl border border-ink-600 p-3 text-xs text-paper-mute">{SAFETY_NOTE}</p>
            <MicGate mic={mic}>
              <Button onClick={() => next()}>
                Begin <ArrowRight size={16} />
              </Button>
            </MicGate>
          </Card>
        )}

        {current.id === "visual" && <VisualExercise onComplete={(v) => next({ visual: v })} />}

        {current.id !== "intro" && current.id !== "done" && current.id !== "visual" && (
          <MicGate mic={mic}>
            {current.id === "room" && (
              <RoomStep
                mic={mic}
                previous={equipment?.noiseFloorDbfs ?? null}
                onDone={(r) => {
                  saveEquipmentCheck({ noiseFloorDbfs: r.dbfs, noiseClass: r.noiseClass, micLabel: mic.session?.deviceLabel ?? null, sampleRate: mic.session?.sampleRate ?? null });
                  next({ noiseFloorDbfs: r.dbfs, noiseClass: r.noiseClass, micLabel: mic.session?.deviceLabel ?? null });
                }}
              />
            )}
            {current.id === "speaking" && <SpeakingStep mic={mic} noiseFloorDbfs={noise} onComplete={(r) => next({ speech: r })} />}
            {current.id === "vowel" && (
              <>
                <Card>
                  <p className="text-sm text-paper-dim">Sing a comfortable “ah” — any pitch that feels easy — and hold it for as long as is comfortable, up to 20 seconds.</p>
                </Card>
                <SustainBody mic={mic} fixedTarget={null} onComplete={(r) => next({ vowel: r })} />
              </>
            )}
            {current.id === "match" && <PitchMatchBody mic={mic} onComplete={(r) => next({ match: r })} />}
            {current.id === "range" && <RangeBody mic={mic} onComplete={(r) => next({ range: r })} />}
            {current.id === "notes" &&
              (targets.length === 0 ? (
                <Card>
                  <p className="mb-4 text-sm text-paper-dim">This step needs your range glide or sustained vowel to choose safe target notes.</p>
                  <Button onClick={skip}>Continue</Button>
                </Card>
              ) : (
                <>
                  <Card>
                    <p className="text-sm text-paper-dim">
                      Note {Math.min(noteIdx + 1, targets.length)} of {targets.length}: <span className="text-paper">{label(targets[Math.min(noteIdx, targets.length - 1)])}</span>. Listen, then hold it gently for a few seconds. These notes are inside the range you just showed — stop if any feels strained.
                    </p>
                  </Card>
                  <SustainBody
                    key={noteIdx}
                    mic={mic}
                    fixedTarget={targets[Math.min(noteIdx, targets.length - 1)]}
                    maxSec={8}
                    onComplete={(r) => {
                      const notes = r ? [...record.notes, r] : record.notes;
                      if (noteIdx + 1 < targets.length) {
                        update({ notes });
                        setNoteIdx(noteIdx + 1);
                      } else next({ notes });
                    }}
                  />
                </>
              ))}
            {current.id === "agility" && (
              <>
                <Card>
                  <p className="text-sm text-paper-dim">You&apos;ll hear five notes up and back down, quickly. Sing them straight back on “ah”. It starts inside the range you showed — skip if it feels strained.</p>
                </Card>
                <PatternBody mic={mic} fixedPattern="five-note-run" startMidi={targets.length ? Math.min(targets[0], targets[targets.length - 1] - 7) : undefined} onComplete={(r) => next({ agility: r })} />
              </>
            )}
            {current.id === "song" && <SongStep mic={mic} noiseFloorDbfs={noise} onComplete={(r) => next({ song: r })} />}
          </MicGate>
        )}

        {current.id === "done" && rec?.profile && (
          <Card>
            <h2 className="mb-2 font-display text-3xl">Assessment complete</h2>
            <p className="mb-5 text-sm text-paper-dim">
              {rec.profile.strengths.length} strength{rec.profile.strengths.length === 1 ? "" : "s"} and {rec.profile.focusAreas.length} focus area{rec.profile.focusAreas.length === 1 ? "" : "s"} found
              {rec.skipped.length ? `, with ${rec.skipped.length} step${rec.skipped.length > 1 ? "s" : ""} skipped` : ""}. Your routine is built from these.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => router.push("/voice")}>
                See your vocal profile <ArrowRight size={16} />
              </Button>
              <Button variant="secondary" onClick={() => router.push("/routine")}>
                Today&apos;s routine
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
