import type { Metadata } from "next";
import vocadito from "../../../../docs/validation/vocadito.json";
import vocalset from "../../../../docs/validation/vocalset.json";
import camera from "../../../../docs/validation/camera.json";
import { PageHeader, Card, Pill } from "@/components/ui/primitives";
import { SOURCES, LEVEL_LABEL, type EvidenceLevel } from "@/lib/evidence/sources";

export const metadata: Metadata = { title: "The science behind VocalIQ" };

const MEASURES: { name: string; how: string; evidence: string; level: EvidenceLevel; refs: string[] }[] = [
  {
    name: "Pitch (fundamental frequency)",
    how: "The McLeod Pitch Method analyses ~43 ms windows of your voice about 94 times a second, in your browser. Frames without a clear periodic signal are discarded rather than guessed.",
    evidence: "A published, widely used pitch-detection algorithm for voice and instruments.",
    level: "studies",
    refs: ["mcleod2005"],
  },
  {
    name: "Pitch accuracy (cents)",
    how: "Average distance from the target after you settle on the note. 100 cents = one semitone.",
    evidence: "Trained musicians notice deviations of about 10 cents; lay listeners tolerate roughly 20–40 cents; a mean error above 50 cents is a research criterion for inaccurate singing. Inaccuracy is usually a mapping problem between hearing and singing, not poor hearing.",
    level: "studies",
    refs: ["larrouyMaestri", "demorestPfordresher2015", "pfordresherBrown2007"],
  },
  {
    name: "Live visual feedback",
    how: "The pitch line, note and cents needle update while you sing.",
    evidence: "Real-time visual feedback gave short-term accuracy gains, especially for beginners; long-term effects are mixed.",
    level: "studies",
    refs: ["wilson2005"],
  },
  {
    name: "Vibrato rate and extent",
    how: "The slow pitch trend is removed from a held note; regular oscillations between 3 and 9 Hz are counted.",
    evidence: "Classical vibrato typically measures 5–7 Hz with up to about ±1 semitone. Measured vibrato does not always match what listeners hear. On professional singers, VocalIQ agreed with a Praat-based reference on 93% of held notes; it rarely reports vibrato that isn't there but misses some.",
    level: "studies",
    refs: ["prame1994", "howes2004", "wilkins2018", "praat"],
  },
  {
    name: "Harmonicity (harmonics-to-noise)",
    how: "Estimated from the height of the autocorrelation peak of each voiced frame.",
    evidence: "Harmonics-to-noise ratio tracks hoarseness. Absolute values depend on the method, so VocalIQ uses it to compare your own takes, not to judge against others. VocalIQ's values rank voices the same way as Praat's (r = 0.98) and drop when singers sing breathily.",
    level: "studies",
    refs: ["yumoto1982", "boersma1993", "praat", "wilkins2018"],
  },
  {
    name: "H1–H2 (first vs second harmonic)",
    how: "Level difference between the first two harmonics of the held note.",
    evidence: "Associated with breathier phonation, but only a weak predictor of how breathy a voice sounds to listeners; strongly affected by vowel and pitch. VocalIQ's values match Praat's (r = 0.96), rise when professional singers sing breathily and fall when they belt.",
    level: "limited",
    refs: ["hillenbrand1994", "praat", "wilkins2018"],
  },
  {
    name: "Ring (2–4 kHz energy)",
    how: "Energy in the 2–4 kHz band relative to lower frequencies.",
    evidence: "In trained classical voices this region forms the singer's formant, which helps a voice carry. Other styles use it differently. In professional singers it rose when belting and fell when singing breathily, as expected.",
    level: "studies",
    refs: ["sundberg1974", "wilkins2018"],
  },
  {
    name: "Comfortable hold length",
    how: "The longest continuous phonation in the sustained-note exercise.",
    evidence: "Healthy adults typically sustain 15–20 s at maximum; single trials vary, and averaging several is more reliable. VocalIQ asks for a comfortable hold, so it reads shorter and is only an indicator of breath management.",
    level: "studies",
    refs: ["goy2013", "speyer2010"],
  },
  {
    name: "Mouth, jaw and head (camera)",
    how: "A 3D face mesh tracked in real time; mouth opening and width are measured relative to the distance between your eyes.",
    evidence: "The face-tracking model is validated against manual annotation. On real video of 54 talkers, VocalIQ's mouth width, opening and jaw measures changed between vowels as phonetics predicts and were unaffected by distance from the camera. Interpreting jaw movement or shoulder rise as signs of tension follows voice-teaching practice, not controlled research.",
    level: "practice",
    refs: ["kartynnik2019", "alghamdi2018", "garnier2018"],
  },
];

const NOT_PROVEN = [
  "Confidence levels (high/medium/low) are VocalIQ's own rules based on signal quality, room noise and amount of data — sensible, but not validated against expert ratings yet.",
  "“No clear change” thresholds when comparing assessments (e.g. 5 cents, 2 seconds) are conservative choices; they need repeat-testing data from real singers.",
  "The comfortable-range estimate uses our own criteria (accurate within 30 cents, steady, sustained), not a published standard.",
  "Routine priorities and how time is split between exercises follow voice-teaching practice; no study has tested this exact plan.",
  "Visible-tongue readings are experimental colour estimates and have not been validated.",
  "Camera feedback thresholds for sung vowels (how much wider AH should open than EE, how much OO should round) are teaching-based choices: the camera test used speech, which moves the mouth far less than singing. Head-movement, shoulder and tension readings were not covered by that test.",
];

type PitchRow = { condition: string; config: string; rawPitchAccuracy: number; shownPitchCorrect: number; medianErrCents: number; voicingFalseAlarm: number };
type NoteRow = { onsetTolMs: number; appPrecision: number; appRecall: number; appF: number; annotator2F: number };

/** Results of validation/vocadito.validation.ts (real singers, expert annotations). */
function ValidationCard() {
  const v = vocadito as unknown as { tracks: number; singers: number; pitch: PitchRow[]; notes: NoteRow[]; intonation: { medianAbsDiffCents: number; pearsonR: number; tracksScored: number } };
  const app = (c: string) => v.pitch.find((r) => r.condition === c && r.config.startsWith("app default"))!;
  const clean = app("clean"), quiet = app("quiet-40dBFS-peak"), noisy = app("noise-10dB");
  const notes = v.notes.find((n) => n.onsetTolMs === 100)!;
  return (
    <Card className="mb-10" id="validation">
      <h2 className="mb-1 font-display text-2xl">Tested on real singers</h2>
      <p className="mb-4 text-sm text-paper-dim">
        VocalIQ&apos;s own analysis code was run on {v.tracks} recordings by {v.singers} real singers whose pitch and notes were annotated by hand{" "}
        <a href="#bittner2021" className="text-xs text-brass hover:underline">[Bittner]</a>.
      </p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {[
          ["Pitch shown correctly", `${Math.round(clean.shownPitchCorrect)}%`, `within half a semitone of the annotation; median error ${clean.medianErrCents}¢`],
          ["Singing detected (clean)", `${Math.round(clean.rawPitchAccuracy)}%`, "of annotated singing frames, with the correct pitch"],
          ["Quiet microphone", `${Math.round(quiet.rawPitchAccuracy)}%`, "detected at −40 dBFS peak (simulated) — move closer if results look sparse"],
          ["Noisy room", `${Math.round(noisy.rawPitchAccuracy)}%`, `detected with noise only 10 dB below the voice (simulated); pitch still ${Math.round(noisy.shownPitchCorrect)}% correct when shown`],
          ["Notes found", `${Math.round(notes.appF)}%`, `F-measure vs. an expert; two experts agree on ${Math.round(notes.annotator2F)}%`],
          ["Song intonation score", `r = ${v.intonation.pearsonR}`, `against the hand-corrected pitch; typical difference ${v.intonation.medianAbsDiffCents}¢`],
        ].map(([k, val, sub]) => (
          <div key={k} className="rounded-xl border border-ink-700 p-3">
            <dt className="text-xs uppercase tracking-[0.14em] text-paper-mute">{k}</dt>
            <dd className="mt-1 font-mono text-2xl text-paper tabular">{val}</dd>
            <dd className="mt-1 text-xs text-paper-dim">{sub}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-paper-mute">
        Limits: studio recordings of songs, mostly amateur voices; no Hindustani material; tone, vibrato, breath and camera measures are not covered by this test. Full tables and method are in the project&apos;s docs/validation/vocadito.md.
      </p>
    </Card>
  );
}

type Agree = { notes: number; pearson: number };
type Group = { technique: string; metric: string; pairs: number; inExpectedDirection: number; signTestP: number };

/** Results of validation/vocalset.validation.ts + vocalset_praat.py (professional singers, Praat reference). */
function ToneValidationCard() {
  const v = vocalset as unknown as { files: number; agreement: Record<string, Agree>; groups: Group[]; vibratoVsPraat: { notes: number; agreementPct: number; sensitivityPct: number; specificityPct: number } };
  const g = (t: string, m: string) => v.groups.find((x) => x.technique === t && x.metric === m)!;
  const vib = v.vibratoVsPraat;
  const items: [string, string, string][] = [
    ["Harmonicity vs Praat", `r = ${v.agreement.hnrDb.pearson}`, `${v.agreement.hnrDb.notes.toLocaleString("en-GB")} notes; ranks voices the same way as the research standard`],
    ["H1–H2 vs Praat", `r = ${v.agreement.h1h2Db.pearson}`, "same notes, independent harmonic measurement"],
    ["Breathy singing detected", `${g("breathy", "h1h2Db").inExpectedDirection}%`, `of ${g("breathy", "h1h2Db").pairs} singer–vowel pairs: H1–H2 rose vs straight singing (Praat: ${g("breathy", "praat_h1h2").inExpectedDirection}%)`],
    ["Belting detected", `${g("belt", "brightnessHz").inExpectedDirection}%`, `of ${g("belt", "brightnessHz").pairs} pairs: brightness rose; ring rose in ${g("belt", "ringDb").inExpectedDirection}%`],
    ["Vibrato vs Praat", `${vib.agreementPct}%`, `agreement on ${vib.notes} held notes; finds ${vib.sensitivityPct}% of vibrato, false alarms on ${100 - vib.specificityPct}% of notes without it`],
  ];
  return (
    <Card className="mb-10" id="validation-tone">
      <h2 className="mb-1 font-display text-2xl">Tone and vibrato, tested on professional singers</h2>
      <p className="mb-4 text-sm text-paper-dim">
        VocalIQ&apos;s tone and vibrato code was run on {v.files} recordings by 20 professional singers who sang straight, breathy, belted and with vibrato on purpose{" "}
        <a href="#wilkins2018" className="text-xs text-brass hover:underline">[Wilkins]</a>, and compared with Praat, the standard research tool{" "}
        <a href="#praat" className="text-xs text-brass hover:underline">[Praat]</a>.
      </p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {items.map(([k, val, sub]) => (
          <div key={k} className="rounded-xl border border-ink-700 p-3">
            <dt className="text-xs uppercase tracking-[0.14em] text-paper-mute">{k}</dt>
            <dd className="mt-1 font-mono text-2xl text-paper tabular">{val}</dd>
            <dd className="mt-1 text-xs text-paper-dim">{sub}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-paper-mute">
        What this shows: the numbers measure what they claim and respond to real changes in technique. What it doesn&apos;t: a &ldquo;right&rdquo; value for your voice — studio microphones were used, and phone or laptop mics colour tone, so compare tone only between takes on the same microphone. The vibrato sample is small (long held notes only). Details: docs/validation/vocalset.md.
      </p>
    </Card>
  );
}

type ShapeTest = { test: string; talkers: number; inExpectedDirectionPct: number };

/** Results of validation/camera (the app's MediaPipe code on real talkers' video). */
function CameraValidationCard() {
  const c = camera as unknown as {
    videos: number; talkers: number; faceTrackedPct: number; vowelTokens: number;
    knownShapes: ShapeTest[]; lombard: { measure: string; largerInNoisePct: number; medianChangePct: number }[];
    invariance: { faceLostAtHalfSizePct: number; mouthOpen: { pearson: number }; mouthWidth: { pearson: number } };
    dlib: { mouthOpen: { pearson: number }; mouthWidth: { pearson: number } };
  };
  const t = (prefix: string) => c.knownShapes.find((x) => x.test.startsWith(prefix))!;
  const lomb = c.lombard.find((x) => x.measure === "mouthOpen")!;
  const items: [string, string, string][] = [
    ["Face tracked", `${Math.round(c.faceTrackedPct)}%`, `of frames in ${c.videos.toLocaleString("en-GB")} videos of ${c.talkers} talkers`],
    ["Lip spreading vs rounding", `${t("Mouth width").inExpectedDirectionPct}%`, "of talkers: mouth measured wider on “ee” than “oo”"],
    ["Jaw drop", `${t("Jaw drop").inExpectedDirectionPct}%`, "of talkers: more jaw drop on open vowels (“ah”) than close ones"],
    ["Opening in noise", `${lomb.largerInNoisePct}%`, `of talkers opened wider when speaking in noise (median +${Math.round(lomb.medianChangePct)}%), as published studies predict`],
    ["Distance from camera", `r = ${Math.min(c.invariance.mouthOpen.pearson, c.invariance.mouthWidth.pearson).toFixed(3)}`, `same frames at half size; face lost in ${c.invariance.faceLostAtHalfSizePct}% of them`],
    ["Rounding score", `${t("Rounding").inExpectedDirectionPct}%`, "of talkers: MediaPipe’s rounding score was not reliable on its own, so OO feedback now also uses mouth width"],
  ];
  return (
    <Card className="mb-10" id="validation-camera">
      <h2 className="mb-1 font-display text-2xl">Camera measures, tested on real faces</h2>
      <p className="mb-4 text-sm text-paper-dim">
        VocalIQ&apos;s own face-tracking code was run on every frame of front-view videos of {c.talkers} people reading the same sentences in quiet and in noise, with each vowel timed{" "}
        <a href="#alghamdi2018" className="text-xs text-brass hover:underline">[Alghamdi]</a>. Effects of noise on lip movement are from{" "}
        <a href="#garnier2018" className="text-xs text-brass hover:underline">[Garnier]</a>.
      </p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {items.map(([k, val, sub]) => (
          <div key={k} className="rounded-xl border border-ink-700 p-3">
            <dt className="text-xs uppercase tracking-[0.14em] text-paper-mute">{k}</dt>
            <dd className="mt-1 font-mono text-2xl text-paper tabular">{val}</dd>
            <dd className="mt-1 text-xs text-paper-dim">{sub}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-paper-mute">
        Limits: speech, not singing, so vowel differences are smaller than in the exercise and the feedback thresholds are not tested; even studio lighting and a head-mounted camera, so head movement, shoulders and tension readings are not covered; the experimental tongue reading is not validated. Agreement with a second face tracker (dlib) was moderate (r ≈ {c.dlib.mouthOpen.pearson.toFixed(2)}–{c.dlib.mouthWidth.pearson.toFixed(2)}). Details: docs/validation/camera.md.
      </p>
    </Card>
  );
}

export default function SciencePage() {
  return (
    <div>
      <PageHeader eyebrow="Help" title={<>The science behind VocalIQ</>}>
        Every measurement and recommendation is labelled with how strong its evidence is. Where something is our own design choice or a teaching convention, we say so.
      </PageHeader>

      <Card className="mb-8">
        <h2 className="mb-3 font-display text-2xl">Evidence levels</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(LEVEL_LABEL) as EvidenceLevel[]).map((l) => (
            <li key={l} className="text-sm text-paper-dim">
              <Pill tone={l === "practice" ? "neutral" : l === "limited" ? "warn" : "tune"}>{LEVEL_LABEL[l].label}</Pill> <span className="ml-1">{LEVEL_LABEL[l].description}</span>
            </li>
          ))}
        </ul>
      </Card>

      <h2 className="mb-3 font-display text-3xl">What VocalIQ measures</h2>
      <div className="mb-10 grid gap-3 md:grid-cols-2">
        {MEASURES.map((m) => (
          <Card key={m.name}>
            <div className="mb-2 flex items-start justify-between gap-3">
              <h3 className="font-display text-xl text-paper">{m.name}</h3>
              <Pill tone={m.level === "practice" ? "neutral" : m.level === "limited" ? "warn" : "tune"}>{LEVEL_LABEL[m.level].label}</Pill>
            </div>
            <p className="mb-2 text-sm text-paper-dim">
              <span className="text-paper-mute">How: </span>
              {m.how}
            </p>
            <p className="text-sm text-paper-dim">
              <span className="text-paper-mute">Evidence: </span>
              {m.evidence}{" "}
              {m.refs.map((r) => (
                <a key={r} href={`#${r}`} className="mr-1 text-xs text-brass hover:underline">
                  [{SOURCES[r].cite.split(/[(,]/)[0].trim()}]
                </a>
              ))}
            </p>
          </Card>
        ))}
      </div>

      <ValidationCard />
      <ToneValidationCard />
      <CameraValidationCard />

      <Card className="mb-10">
        <h2 className="mb-3 font-display text-2xl">What isn&apos;t proven yet</h2>
        <ul className="space-y-2 text-sm leading-relaxed text-paper-dim">
          {NOT_PROVEN.map((n) => (
            <li key={n}>· {n}</li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-paper-mute">VocalIQ is a practice tool, not a medical device. Its measurements are acoustic and visual indicators, not diagnoses.</p>
      </Card>

      <h2 className="mb-3 font-display text-3xl">References</h2>
      <ol className="flex flex-col gap-3">
        {Object.values(SOURCES).map((s) => (
          <li key={s.id} id={s.id} className="scroll-mt-24 rounded-2xl border border-ink-700 bg-ink-900/80 p-4 target:border-brass">
            <p className="text-sm text-paper">{s.cite}</p>
            <p className="mt-1 text-sm text-paper-dim">{s.finding}</p>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block break-all text-xs text-brass hover:underline">
              {s.url}
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
