/**
 * Tone & vibrato validation, step 1 of 2: runs the app's own pitch, sustain,
 * vibrato and tone code on VocalSet (Wilkins et al., 2018; CC BY 4.0) —
 * professional singers performing labelled techniques — and writes per-note
 * results for step 2 (validation/vocalset_praat.py), which adds Praat reference
 * values and statistics.
 *
 *   VOCALSET_DIR=/path/to/VocalSet/FULL VOCALSET_OUT=/tmp/app.json npm run validate -- vocalset
 *
 * Uses: arpeggios {straight, breathy, belt, vibrato}, long_tones/straight,
 * excerpts {straight, vibrato}. Skipped when VOCALSET_DIR is unset.
 */
import { describe, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { trackPitch, type PitchFrame } from "@/lib/audio/pitch";
import { heldNotes } from "@/lib/analysis/song";
import { analyseSustain } from "@/lib/analysis/sustain";
import { analyseTone } from "@/lib/analysis/tone";

const DIR = process.env.VOCALSET_DIR;
const OUT = process.env.VOCALSET_OUT ?? "vocalset-app.json";

function readWav(file: string): { sr: number; samples: Float32Array } {
  const b = fs.readFileSync(file);
  let p = 12, sr = 0, ch = 1;
  while (p < b.length) {
    const id = b.toString("ascii", p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === "fmt ") { ch = b.readUInt16LE(p + 10); sr = b.readUInt32LE(p + 12); }
    if (id === "data") {
      const n = Math.floor(size / 2 / ch), out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = b.readInt16LE(p + 8 + i * 2 * ch) / 32768;
      return { sr, samples: out };
    }
    p += 8 + size + (size % 2);
  }
  throw new Error("no data chunk: " + file);
}

function walk(d: string): string[] {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".wav") ? [path.join(d, e.name)] : []));
}

interface NoteOut {
  start: number; end: number; f0: number;
  /** Sustain core used for tone (as in the Sustained-note exercise). */
  coreStart: number; coreEnd: number;
  tone: ReturnType<typeof analyseTone>;
  vibrato: { detected: boolean; rateHz: number | null; extentCents: number | null } | null;
}

describe.skipIf(!DIR)("VocalSet: app measurements", () => {
  it("extracts tone and vibrato per held note", { timeout: 1_800_000 }, () => {
    const files = walk(DIR!).filter((f) => /\/(arpeggios\/(straight|breathy|belt|vibrato)|long_tones\/straight|excerpts\/(straight|vibrato))\//.test(f));
    const rows = files.map((file) => {
      const rel = path.relative(DIR!, file);
      const [singer, task, technique] = rel.split(path.sep);
      const vowel = task === "excerpts" ? null : (path.basename(file, ".wav").match(/_([aeiou])$/)?.[1] ?? null);
      const { sr, samples } = readWav(file);
      const frames = trackPitch(samples, sr);
      // Long tones: the whole take is one note. Others: each held note ≥ 0.4 s.
      const groups: PitchFrame[][] = task === "long_tones" ? [frames] : heldNotes(frames, { minSec: 0.4 }).map((n) => frames.filter((f) => f.t >= n[0].t && f.t <= n[n.length - 1].t));
      const notes: NoteOut[] = [];
      for (const g of groups) {
        const m = analyseSustain(g);
        const voiced = g.filter((f) => f.freq !== null);
        if (voiced.length < 10) continue;
        const start = voiced[0].t, end = voiced[voiced.length - 1].t;
        // Same core the app uses for tone: sustain core if ≥ 1 s, else the note minus 80 ms each side.
        const coreStart = m ? m.coreStart : start + 0.08, coreEnd = m ? m.coreEnd : end - 0.08;
        const tone = analyseTone(samples, sr, frames, { from: coreStart, to: coreEnd });
        const f0 = Math.exp(voiced.reduce((a, f) => a + Math.log(f.freq!), 0) / voiced.length);
        notes.push({ start, end, f0, coreStart, coreEnd, tone, vibrato: m ? { detected: m.vibrato.detected, rateHz: m.vibrato.rateHz, extentCents: m.vibrato.extentCents } : null });
      }
      return { file: rel, singer, task, technique, vowel, sr, frameSize: 2048, notes };
    });
    fs.writeFileSync(OUT, JSON.stringify(rows));
    console.log(`wrote ${rows.length} files, ${rows.reduce((a, r) => a + r.notes.length, 0)} notes → ${OUT}`);
  });
});
