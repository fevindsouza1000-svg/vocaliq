import type { Metadata } from "next";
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
    evidence: "Classical vibrato typically measures 5–7 Hz with up to about ±1 semitone. Measured vibrato does not always match what listeners hear.",
    level: "studies",
    refs: ["prame1994", "howes2004"],
  },
  {
    name: "Harmonicity (harmonics-to-noise)",
    how: "Estimated from the height of the autocorrelation peak of each voiced frame.",
    evidence: "Harmonics-to-noise ratio tracks hoarseness. Absolute values depend on the method, so VocalIQ uses it to compare your own takes, not to judge against others.",
    level: "studies",
    refs: ["yumoto1982", "boersma1993"],
  },
  {
    name: "H1–H2 (first vs second harmonic)",
    how: "Level difference between the first two harmonics of the held note.",
    evidence: "Associated with breathier phonation, but only a weak predictor of how breathy a voice sounds; strongly affected by vowel and pitch.",
    level: "limited",
    refs: ["hillenbrand1994"],
  },
  {
    name: "Ring (2–4 kHz energy)",
    how: "Energy in the 2–4 kHz band relative to lower frequencies.",
    evidence: "In trained classical voices this region forms the singer's formant, which helps a voice carry. Other styles use it differently.",
    level: "studies",
    refs: ["sundberg1974"],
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
    evidence: "The face-tracking model is validated against manual annotation. Interpreting jaw movement or shoulder rise as signs of tension follows voice-teaching practice, not controlled research.",
    level: "practice",
    refs: ["kartynnik2019"],
  },
];

const NOT_PROVEN = [
  "Confidence levels (high/medium/low) are VocalIQ's own rules based on signal quality, room noise and amount of data — sensible, but not validated against expert ratings yet.",
  "“No clear change” thresholds when comparing assessments (e.g. 5 cents, 2 seconds) are conservative choices; they need repeat-testing data from real singers.",
  "The comfortable-range estimate uses our own criteria (accurate within 30 cents, steady, sustained), not a published standard.",
  "Routine priorities and how time is split between exercises follow voice-teaching practice; no study has tested this exact plan.",
  "Visible-tongue readings are experimental colour estimates and have not been validated.",
];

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
