/**
 * Real-singer validation against vocadito (Bittner et al., 2021; CC BY 4.0):
 * 40 solo a-cappella excerpts by 29 singers in 7 languages, with manually
 * corrected f0 and two independent note annotations.
 *
 *   VOCADITO_DIR=/path/to/vocadito npm run validate
 *
 * Runs the app's own pitch tracker (same frame/hop/thresholds as the live
 * engine at 44.1 kHz) and analysis code on the recordings, and reports
 * standard MIR metrics (as in mir_eval) against the annotations. Writes
 * docs/validation/vocadito.md and .json. Skipped when VOCADITO_DIR is unset.
 */
import { describe, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { trackPitch, type PitchFrame, type PitchTrackerOptions } from "@/lib/audio/pitch";
import { sungNotes } from "@/lib/analysis/sequence";
import { analyseSong, heldNotes } from "@/lib/analysis/song";
import { median, percentile } from "@/lib/analysis/stats";
import { freqToMidi } from "@/lib/audio/notes";

const DIR = process.env.VOCADITO_DIR;
const FRAME = 2048;
const HOP = 512;

interface Track { id: number; singer: string; language: string; sr: number; samples: Float32Array; f0: { t: number; f: number }[]; notesA1: Note[]; notesA2: Note[] }
interface Note { start: number; end: number; midi: number }

function readWav(file: string): { sr: number; samples: Float32Array } {
  const b = fs.readFileSync(file);
  let p = 12, sr = 0, ch = 1, bits = 16;
  while (p < b.length) {
    const id = b.toString("ascii", p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === "fmt ") { ch = b.readUInt16LE(p + 10); sr = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); }
    if (id === "data") {
      if (bits !== 16) throw new Error("16-bit PCM only");
      const n = size / 2 / ch, out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = b.readInt16LE(p + 8 + i * 2 * ch) / 32768;
      return { sr, samples: out };
    }
    p += 8 + size + (size % 2);
  }
  throw new Error("no data chunk");
}
const csv = (file: string) => fs.readFileSync(file, "utf8").trim().split(/\r?\n/).map((l) => l.split(",").map(Number));
const notes = (file: string): Note[] => csv(file).map(([s, f, d]) => ({ start: s, end: s + d, midi: freqToMidi(f) }));

function load(dir: string): Track[] {
  const rows = fs.readFileSync(path.join(dir, "vocadito_metadata.csv"), "utf8").trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
  return rows.map(([id, singer, , language]) => {
    const n = Number(id);
    const { sr, samples } = readWav(path.join(dir, "Audio", `vocadito_${n}.wav`));
    return {
      id: n, singer, language, sr, samples,
      f0: csv(path.join(dir, "Annotations/F0", `vocadito_${n}_f0.csv`)).map(([t, f]) => ({ t, f })),
      notesA1: notes(path.join(dir, "Annotations/Notes", `vocadito_${n}_notesA1.csv`)),
      notesA2: notes(path.join(dir, "Annotations/Notes", `vocadito_${n}_notesA2.csv`)),
    };
  });
}

/** Reference f0 at time t (nearest annotated sample; 0 = unvoiced). */
function refAt(f0: Track["f0"], t: number): number {
  const step = f0[1].t - f0[0].t;
  const i = Math.round((t - f0[0].t) / step);
  return i >= 0 && i < f0.length ? f0[i].f : 0;
}

interface FrameStats { refVoiced: number; refUnvoiced: number; hitVoiced: number; falseAlarm: number; rpa: number; rca: number; shownVoiced: number; shownCorrect: number; errs: number[] }
function frameStats(track: Track, frames: PitchFrame[], sr: number): FrameStats {
  const s: FrameStats = { refVoiced: 0, refUnvoiced: 0, hitVoiced: 0, falseAlarm: 0, rpa: 0, rca: 0, shownVoiced: 0, shownCorrect: 0, errs: [] };
  for (const fr of frames) {
    const tc = fr.t - FRAME / 2 / sr; // frame centre
    const ref = refAt(track.f0, tc);
    const est = fr.freq;
    if (est !== null) s.shownVoiced++;
    if (ref > 0) {
      s.refVoiced++;
      if (est !== null) {
        s.hitVoiced++;
        const c = 1200 * Math.log2(est / ref);
        if (Math.abs(c) <= 50) { s.rpa++; s.shownCorrect++; s.errs.push(Math.abs(c)); }
        const chroma = ((c % 1200) + 1800) % 1200 - 600;
        if (Math.abs(chroma) <= 50) s.rca++;
      }
    } else {
      s.refUnvoiced++;
      if (est !== null) s.falseAlarm++;
    }
  }
  return s;
}

/** Note matching as in mir_eval.transcription: onset within ±tol s, pitch within ±50 cents, one-to-one. */
function noteF(ref: Note[], est: Note[], onsetTol: number): { p: number; r: number; f: number } {
  const used = new Set<number>();
  let tp = 0;
  for (const r of ref) {
    let best = -1, bestD = Infinity;
    est.forEach((e, j) => {
      if (used.has(j)) return;
      const d = Math.abs(e.start - r.start);
      if (d <= onsetTol && Math.abs(e.midi - r.midi) * 100 <= 50 && d < bestD) { best = j; bestD = d; }
    });
    if (best >= 0) { used.add(best); tp++; }
  }
  const p = est.length ? tp / est.length : 0, r = ref.length ? tp / ref.length : 0;
  return { p, r, f: p + r ? (2 * p * r) / (p + r) : 0 };
}

function degrade(x: Float32Array, kind: string): Float32Array {
  const out = new Float32Array(x.length);
  let seed = 12345;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const sigRms = Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
  if (kind === "clean") return x;
  if (kind === "quiet-40dBFS-peak") { const g = 0.01 / peak; for (let i = 0; i < x.length; i++) out[i] = x[i] * g; return out; }
  const snr = kind === "noise-20dB" ? 20 : 10;
  const nRms = sigRms / 10 ** (snr / 20);
  for (let i = 0; i < x.length; i++) out[i] = x[i] + rand() * nRms * Math.sqrt(3); // uniform noise with the given RMS
  return out;
}

const pct = (a: number, b: number) => (b ? (100 * a) / b : 0);
const r1 = (x: number) => Math.round(x * 10) / 10;

describe.skipIf(!DIR)("vocadito validation", () => {
  it("measures the app against real singers", { timeout: 900_000 }, () => {
    const tracks = load(DIR!);
    const report: Record<string, unknown> = { dataset: "vocadito (Bittner et al. 2021, CC BY 4.0)", tracks: tracks.length, singers: new Set(tracks.map((t) => t.singer)).size, frame: FRAME, hop: HOP };

    // 1) Frame-level pitch under conditions and clarity thresholds.
    const configs: { name: string; opts: PitchTrackerOptions }[] = [
      { name: "app default (gate -60 dBFS, clarity 0.85)", opts: {} },
      { name: "previous gate -50 dBFS", opts: { minRms: 0.003 } },
      { name: "clarity 0.80", opts: { minClarity: 0.8 } },
      { name: "clarity 0.90", opts: { minClarity: 0.9 } },
    ];
    const conditions = ["clean", "quiet-40dBFS-peak", "noise-20dB", "noise-10dB"];
    const pitchRows: Record<string, number | string>[] = [];
    const appFrames = new Map<number, PitchFrame[]>();
    for (const cond of conditions) {
      for (const cfg of configs) {
        if (cond !== "clean" && cfg.name !== configs[0].name && cfg.name !== configs[1].name) continue;
        const tot: FrameStats = { refVoiced: 0, refUnvoiced: 0, hitVoiced: 0, falseAlarm: 0, rpa: 0, rca: 0, shownVoiced: 0, shownCorrect: 0, errs: [] };
        const perTrackRpa: number[] = [];
        for (const tr of tracks) {
          const frames = trackPitch(degrade(tr.samples, cond), tr.sr, FRAME, HOP, cfg.opts);
          if (cond === "clean" && cfg.name === configs[0].name) appFrames.set(tr.id, frames);
          const s = frameStats(tr, frames, tr.sr);
          perTrackRpa.push(pct(s.rpa, s.refVoiced));
          for (const k of ["refVoiced", "refUnvoiced", "hitVoiced", "falseAlarm", "rpa", "rca", "shownVoiced", "shownCorrect"] as const) tot[k] += s[k];
          tot.errs.push(...s.errs);
        }
        pitchRows.push({
          condition: cond, config: cfg.name,
          voicingRecall: r1(pct(tot.hitVoiced, tot.refVoiced)),
          voicingFalseAlarm: r1(pct(tot.falseAlarm, tot.refUnvoiced)),
          rawPitchAccuracy: r1(pct(tot.rpa, tot.refVoiced)),
          rawChromaAccuracy: r1(pct(tot.rca, tot.refVoiced)),
          shownPitchCorrect: r1(pct(tot.shownCorrect, tot.shownVoiced)),
          medianErrCents: r1(median(tot.errs)), p90ErrCents: r1(percentile(tot.errs, 90)),
          worstTrackRpa: r1(Math.min(...perTrackRpa)),
        });
      }
    }
    report.pitch = pitchRows;

    // 2) Note detection (the segmentation used to score patterns) vs annotator 1; annotator 2 vs 1 = human ceiling.
    const noteRows: Record<string, number | string>[] = [];
    for (const tol of [0.05, 0.1]) {
      const app: { p: number; r: number; f: number }[] = [], prev: { p: number; r: number; f: number }[] = [], human: { p: number; r: number; f: number }[] = [];
      for (const tr of tracks) {
        const est = sungNotes(appFrames.get(tr.id)!).map((n) => ({ start: n.start - FRAME / 2 / tr.sr, end: n.end, midi: n.midi }));
        app.push(noteF(tr.notesA1, est, tol));
        human.push(noteF(tr.notesA1, tr.notesA2, tol));
        const old = heldNotes(appFrames.get(tr.id)!, { minSec: 0.12, splitCents: 70 }).map((n) => ({ start: n[0].t - FRAME / 2 / tr.sr, end: n[n.length - 1].t, midi: median((n.length > 6 ? n.slice(2, -2) : n).map((f) => freqToMidi(f.freq))) }));
        prev.push(noteF(tr.notesA1, old, tol));
      }
      const avg = (a: { p: number; r: number; f: number }[], k: "p" | "r" | "f") => r1((100 * a.reduce((s, x) => s + x[k], 0)) / a.length);
      noteRows.push({ onsetTolMs: tol * 1000, appPrecision: avg(app, "p"), appRecall: avg(app, "r"), appF: avg(app, "f"), previous120msF: avg(prev, "f"), annotator2F: avg(human, "f") });
    }
    report.notes = noteRows;

    // Synthetic room-only input: false notes from noise alone (no singer).
    let faFrames = 0, allFrames = 0;
    {
      let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
      const room = new Float32Array(44100 * 60).map(() => rnd() * 0.001 * Math.sqrt(3)); // −60 dBFS broadband
      for (const f of trackPitch(room, 44100, FRAME, HOP)) { allFrames++; if (f.freq !== null) faFrames++; }
    }
    report.noiseOnly = { description: "60 s of broadband noise at -60 dBFS, no singer", falseNoteFramesPct: r1(pct(faFrames, allFrames)) };

    // 3) Song intonation score: app frames vs the same metric on the annotated f0.
    const diffs: number[] = [], pairs: [number, number][] = [];
    for (const tr of tracks) {
      const ours = analyseSong(appFrames.get(tr.id)!);
      const refFrames: PitchFrame[] = tr.f0.map((x) => ({ t: x.t, freq: x.f > 0 ? x.f : null, clarity: x.f > 0 ? 1 : 0, rms: 0.1 }));
      const truth = analyseSong(refFrames);
      if (ours && truth) {
        diffs.push(Math.abs(ours.medianAbsDeviationCents - truth.medianAbsDeviationCents));
        pairs.push([ours.medianAbsDeviationCents, truth.medianAbsDeviationCents]);
      }
    }
    const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length, my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
    const cov = pairs.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0), vx = pairs.reduce((s, p) => s + (p[0] - mx) ** 2, 0), vy = pairs.reduce((s, p) => s + (p[1] - my) ** 2, 0);
    report.intonation = { tracksScored: pairs.length, medianAbsDiffCents: r1(median(diffs)), p90AbsDiffCents: r1(percentile(diffs, 90)), pearsonR: Math.round((cov / Math.sqrt(vx * vy)) * 100) / 100 };

    // Write report.
    const out = path.resolve("docs/validation");
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, "vocadito.json"), JSON.stringify(report, null, 2) + "\n");
    const table = (rows: Record<string, number | string>[]) => {
      const keys = Object.keys(rows[0]);
      return [`| ${keys.join(" | ")} |`, `| ${keys.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${keys.map((k) => r[k]).join(" | ")} |`)].join("\n");
    };
    const it = report.intonation as Record<string, number>;
    fs.writeFileSync(
      path.join(out, "vocadito.md"),
      `# Validation on real singers: vocadito

Generated by \`validation/vocadito.validation.ts\` (\`VOCADITO_DIR=… npm run validate\`). Dataset: ${report.tracks} solo a-cappella excerpts, ${report.singers} singers, 7 languages, manually corrected f0 and two independent note annotations (Bittner, Pasalo, Bosch, Meseguer-Brocal & Rubinstein, 2021, “vocadito: A dataset of solo vocals with f0, note, and lyric annotations”, CC BY 4.0, https://zenodo.org/records/5578807). The app's own code is run unchanged on the audio (frame ${FRAME}, hop ${HOP}, 44.1 kHz).

## 1. Pitch tracking (frame level)

Metrics follow mir_eval's melody measures. *Raw pitch accuracy* = share of annotated voiced frames where the app shows a pitch within ±50 cents. *Shown pitch correct* = when the app displays a note, how often it is within ±50 cents of the annotation (what a user sees). Degraded conditions are synthetic: quiet = scaled to −40 dBFS peak; noise = white noise at the given SNR.

${table(pitchRows)}

## 2. Note detection

The held-note segmentation used to score patterns, compared with annotator 1 (onset within the tolerance, pitch within ±50 cents, one-to-one). Annotator 2 against annotator 1 shows how much two trained humans agree under the same rule.

${table(noteRows)}

Noise alone (no singer, 60 s of broadband noise at −60 dBFS): ${(report.noiseOnly as { falseNoteFramesPct: number }).falseNoteFramesPct}% of frames shown as a note. Steady tonal hum is handled by setting the gate 6 dB above the room level measured in the room check (unit-tested).

## 3. Song intonation score

The song step's “median distance of held notes from the nearest semitone”, computed from the app's pitch track versus the same metric on the annotated f0 (${it.tracksScored} tracks scorable): median absolute difference ${it.medianAbsDiffCents} cents (90th percentile ${it.p90AbsDiffCents}), Pearson r = ${it.pearsonR}.

## What this does and doesn't show

- These are real singers, but studio-quality recordings of mostly untrained-to-amateur voices singing songs. Phone and laptop microphones, room echo and very high or very low voices are only partly covered (quiet and noise rows are simulated).
- Note detection is tuned for held notes, as in scales and patterns; fast ornaments are often merged, so recall is below the human annotators'.
- vocadito has no Hindustani material; sargam features are not validated here.
- Tone, vibrato, breath and camera measures are not validated by this dataset.
- Parameters changed on the basis of this data (silence gate, minimum note length) were chosen from a handful of round values; the dataset is small (40 excerpts), so treat the numbers as estimates.
`,
    );
    console.log(JSON.stringify(report, null, 1));
  });
});
