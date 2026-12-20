/**
 * Practice exercise library. Content is coaching guidance, not measurement;
 * exercises with a `tool` link to a measured exercise or a Studio tool.
 * Every entry must explain what, why, how, repetitions, what to listen for
 * and what to avoid (spec §7).
 */
import type { FocusArea } from "@/lib/assessment/profile";
import type { Experience } from "@/lib/profile/types";

export type Block = "warmup" | "cooldown" | "song" | FocusArea;
export type Pathway = "any" | "hindustani" | "western";
export type Intensity = "gentle" | "moderate" | "demanding";

export interface PracticeExercise {
  id: string;
  title: string;
  blocks: Block[];
  levels: Experience[];
  pathway: Pathway;
  intensity: Intensity;
  what: string;
  why: string;
  how: string[];
  reps: string;
  listenFor: string[];
  avoid: string[];
  tool?: { href: string; label: string };
}

const ALL: Experience[] = ["beginner", "intermediate", "advanced", "professional"];
const MID_UP: Experience[] = ["intermediate", "advanced", "professional"];
const ADV: Experience[] = ["advanced", "professional"];
const TUNER = { href: "/studio", label: "Open live pitch" };
const DRONE = { href: "/studio#drone", label: "Open Sa drone" };
const pat = (id: string, label = "Practise with the pattern player") => ({ href: `/studio/patterns?p=${id}`, label });

export const LIBRARY: PracticeExercise[] = [
  /* ------------------------------- Warm-ups ------------------------------ */
  {
    id: "warm-lip-trill", title: "Lip trills & humming slides", blocks: ["warmup"], levels: ALL, pathway: "any", intensity: "gentle",
    what: "Bubble your lips (or hum on “mm”) while sliding gently up and down through the middle of your voice.",
    why: "Semi-occluded sounds wake up the voice with very little effort and balance airflow before singing.",
    how: ["Relax your face; lightly support your cheeks with fingertips if the trill stops.", "Slide up a fifth and back down on one breath.", "Move the starting pitch up and down by small steps."],
    reps: "6–10 slides, resting a breath between each.", listenFor: ["An even, unbroken buzz", "No pushing as the pitch rises"], avoid: ["Forcing air to keep the trill going", "Going higher than is easy this early"],
  },
  {
    id: "warm-omkar", title: "Omkar & humming on Sa", blocks: ["warmup"], levels: ALL, pathway: "hindustani", intensity: "gentle", tool: DRONE,
    what: "With the drone on your Sa, sing a long “Om” — open “O” closing to “mm” — on Sa, then on mandra Pa and back.",
    why: "Settles the voice onto your tonic and connects breath to a steady, resonant hum before riyaz.",
    how: ["Start the drone on your Sa.", "Inhale low and slow; sing “Ooo…mmm” on Sa for a comfortable length.", "Repeat on mandra Pa, then Sa again."],
    reps: "5–8 long Oms.", listenFor: ["Blending with the drone (no beating)", "A gentle buzz in the lips and face on “mm”"], avoid: ["Pressing the throat to sound deeper", "Running out of air — end each Om early"],
  },
  {
    id: "warm-straw", title: "Straw phonation", blocks: ["warmup", "cooldown"], levels: ALL, pathway: "any", intensity: "gentle",
    what: "Hum through a narrow straw (or into cupped hands) while gliding and singing simple patterns.",
    why: "Back-pressure from the straw lets the vocal folds vibrate efficiently — a well-researched warm-up and recovery exercise.",
    how: ["Seal your lips around the straw; no air should escape from your nose.", "Glide up and down gently.", "Then sing a simple five-note scale into the straw."],
    reps: "2–3 minutes in short sets.", listenFor: ["Steady airflow through the straw", "Easy sound throughout"], avoid: ["Puffing your cheeks", "Loud singing into the straw"],
  },
  /* ------------------------------- Cool-down ----------------------------- */
  {
    id: "cool-hum", title: "Descending hums", blocks: ["cooldown"], levels: ALL, pathway: "any", intensity: "gentle",
    what: "Soft hums sliding down from the middle of your voice to the bottom, like a relaxed sigh.",
    why: "Brings the voice back to a relaxed, speech-like state after practice.",
    how: ["Hum softly on “mm”.", "Slide downward slowly, letting the jaw hang loose.", "Finish with a few gentle yawns-sighs."],
    reps: "5–6 slides.", listenFor: ["Easy, quiet sound", "Relaxed jaw and tongue"], avoid: ["Pushing low notes for depth"],
  },
  /* ---------------------------- Pitch accuracy --------------------------- */
  {
    id: "pa-match", title: "Pitch matching set", blocks: ["pitch-accuracy"], levels: ALL, pathway: "any", intensity: "moderate", tool: { href: "/studio/match", label: "Start measured pitch matching" },
    what: "Hear five reference notes and sing each back; VocalIQ measures how accurately and quickly you land.",
    why: "Directly trains — and tracks — the ear–voice link behind singing in tune.",
    how: ["Listen to the whole reference.", "Imagine the note before you sing.", "Sing it back softly and hold it steady."],
    reps: "1–3 sets of five notes.", listenFor: ["Landing directly on the note", "A steady hold after arriving"], avoid: ["Sliding up from below", "Singing loudly to find the pitch"],
  },
  {
    id: "pa-sing-check", title: "Sing, check, adjust", blocks: ["pitch-accuracy", "intonation"], levels: ALL, pathway: "any", intensity: "gentle", tool: pat("five-note-scale"),
    what: "Sing a slow five-note scale on “la”, holding each note while watching the live pitch display; adjust until the line is centred.",
    why: "Seeing your pitch while you sing helps you connect what you hear and feel with what you're actually producing.",
    how: ["Pick a comfortable starting note on the keyboard.", "Sing each scale note for about two seconds.", "If the line is off-centre, adjust gently — then sing it again without looking."],
    reps: "3 scales, starting a step higher each time.", listenFor: ["Matching the note before looking", "Small, calm corrections"], avoid: ["Staring at the screen instead of listening", "Large lurching corrections"],
  },
  {
    id: "pa-intervals", title: "Interval ladder", blocks: ["pitch-accuracy"], levels: MID_UP, pathway: "western", intensity: "moderate", tool: pat("intervals-ladder"),
    what: "From a reference note, sing seconds, thirds, fourths and fifths up and back to the reference.",
    why: "Accurate intervals are what melodies are built from; this trains your inner sense of distance between notes.",
    how: ["Play a reference on the keyboard.", "Sing 1–2–1, 1–3–1, 1–4–1, 1–5–1 on “la”.", "Check the landing note with the live pitch display."],
    reps: "2 rounds; then repeat descending (1–♭7–1 etc.).", listenFor: ["Returning exactly to the starting note", "Clean jumps without sliding"], avoid: ["Rushing the leap"],
  },
  {
    id: "hi-sa-identify", title: "Sa identification against the drone", blocks: ["pitch-accuracy", "pitch-stability"], levels: ALL, pathway: "hindustani", intensity: "gentle", tool: DRONE,
    what: "With the drone playing, find and hold your Sa, then Pa, then taar Sa, listening for complete blending.",
    why: "Locking onto Sa and Pa against the drone is the foundation of Hindustani intonation.",
    how: ["Start the drone on your Sa.", "Hum, then sing “aa” on Sa until there's no beating against the drone.", "Move to Pa and taar Sa, returning to Sa each time."],
    reps: "5 rounds of Sa–Pa–Sa'.", listenFor: ["The beating disappearing as you lock in", "Effortless return to Sa"], avoid: ["Approaching Sa from below every time"],
  },
  {
    id: "hi-sargam", title: "Sargam with the drone", blocks: ["pitch-accuracy", "intonation"], levels: ALL, pathway: "hindustani", intensity: "moderate", tool: pat("sargam-aroha-avaroha"),
    what: "Sing S R G m P D N Ṡ and back in madhya saptak against the drone, slowly and evenly.",
    why: "Builds accurate placement of every shuddha swara relative to your Sa.",
    how: ["Drone on your Sa.", "Sing each swara for two beats, naming it.", "Descend the same way; then repeat on “aa”."],
    reps: "3 rounds, slow tempo.", listenFor: ["Each swara settling in relation to Sa", "Even volume across the octave"], avoid: ["Rushing between swaras", "Sharpening Ga and Ni"],
  },
  /* ---------------------------- Pitch stability -------------------------- */
  {
    id: "st-sustain", title: "Sustained vowel holds", blocks: ["pitch-stability", "breath"], levels: ALL, pathway: "any", intensity: "moderate", tool: { href: "/studio/sustain", label: "Start measured sustained note" },
    what: "Hold a comfortable note on “ah” at a moderate volume; VocalIQ measures stability, drift and vibrato.",
    why: "Steady holds build the coordination of breath and voice that every phrase relies on.",
    how: ["Choose a comfortable target note.", "Breathe low and easy.", "Hold at an even volume; stop before it feels effortful."],
    reps: "3 holds, 30 seconds' rest between.", listenFor: ["No sag at the end of the breath", "An even tone"], avoid: ["Squeezing out the last seconds"],
  },
  {
    id: "st-even-holds", title: "Even-volume holds on “oo”", blocks: ["pitch-stability", "tone-clarity"], levels: ALL, pathway: "any", intensity: "gentle", tool: TUNER,
    what: "Hold notes on “oo” for 6–8 seconds, keeping both pitch and volume perfectly level.",
    why: "“Oo” is a forgiving vowel for stability; holding volume constant removes a common cause of pitch wobble.",
    how: ["Pick three notes in the middle of your range.", "Hold each for 6–8 seconds on “oo”.", "Watch that the pitch line stays flat."],
    reps: "2 rounds of three notes.", listenFor: ["A flat, steady line", "Constant loudness"], avoid: ["Getting louder to stay steady"],
  },
  {
    id: "hi-swara-sustain", title: "Sustained swara practice", blocks: ["pitch-stability", "breath"], levels: ALL, pathway: "hindustani", intensity: "moderate", tool: DRONE,
    what: "Kharaj-style long tones: hold Sa, mandra Pa and madhya Ma against the drone for as long as is comfortable.",
    why: "Long, unwavering swaras are the core of riyaz for stability and tonal steadiness.",
    how: ["Drone on.", "Hold each swara on “aa”, letting the sound sit on the drone.", "Rest a full breath between swaras."],
    reps: "3 swaras × 3 holds.", listenFor: ["No wavering as breath runs low", "Rich blend with the drone"], avoid: ["Forcing mandra notes for depth"],
  },
  {
    id: "adv-messa", title: "Messa di voce", blocks: ["pitch-stability", "breath", "tone-clarity"], levels: ADV, pathway: "any", intensity: "demanding", tool: TUNER,
    what: "On one held note, crescendo from soft to loud and back to soft without changing pitch or tone colour.",
    why: "The classic test and builder of dynamic control and breath management.",
    how: ["Choose a comfortable mid-range note.", "Start very soft, swell over 4 counts, return over 4 counts.", "Watch the pitch line for drift during the swell."],
    reps: "4–6 repetitions on different notes.", listenFor: ["Pitch staying level through the swell", "Smooth, not stepped, dynamics"], avoid: ["Pitch rising with volume", "Pressing at the loudest point"],
  },
  /* ---------------------------------- Breath ----------------------------- */
  {
    id: "br-hiss", title: "Sustained hiss and buzz", blocks: ["breath"], levels: ALL, pathway: "any", intensity: "gentle",
    what: "Exhale on a steady “sss”, then on a voiced “zzz”, keeping the flow even from start to finish.",
    why: "Trains an even, unhurried exhale — the basis of breath management in singing.",
    how: ["Inhale low (belly and sides expand), shoulders relaxed.", "Hiss on “sss” at an even strength.", "Repeat on “zzz”, then “vvv”."],
    reps: "4 of each, resting between.", listenFor: ["Constant strength from start to end", "No gasp on the inhale"], avoid: ["Lifting the shoulders to breathe", "Emptying every last bit of air"],
  },
  {
    id: "br-phrase", title: "One-breath phrases", blocks: ["breath"], levels: ALL, pathway: "any", intensity: "moderate",
    what: "Count aloud on one note (“one, two, three…”) in a single breath, adding one count each round.",
    why: "Builds phrase length gradually without strain.",
    how: ["Pick a comfortable note.", "Count on that note at a steady pace.", "Stop when it still feels easy; next round, add one count."],
    reps: "5 rounds.", listenFor: ["The last count sounding like the first"], avoid: ["Squeezing extra counts at the end"],
  },
  {
    id: "br-pulses", title: "Breath pulses", blocks: ["breath", "agility"], levels: MID_UP, pathway: "any", intensity: "moderate",
    what: "Short, light “ha-ha-ha” or “hup” pulses on a single note, each pulse a gentle engagement of the abdomen.",
    why: "Develops the quick, flexible breath coordination needed for runs and staccato.",
    how: ["Place a hand on your belly.", "Sing 8 short “ha” pulses on one note.", "Move the note up and down by steps."],
    reps: "3 sets of 8 pulses.", listenFor: ["Clean, separate notes", "No throat clicks"], avoid: ["Pushing hard from the throat"],
  },
  /* ---------------------------------- Range ------------------------------ */
  {
    id: "rg-siren", title: "Gentle sirens", blocks: ["range", "register"], levels: ALL, pathway: "any", intensity: "moderate", tool: { href: "/studio/range", label: "Start measured range glide" },
    what: "Glide on “ng” or a lip trill from low to high and back, lightly and smoothly.",
    why: "Explores and gradually extends your range while smoothing transitions between registers.",
    how: ["Start in the middle of your voice.", "Glide down, then up, keeping the sound light.", "Let the sound thin out at the top rather than pushing."],
    reps: "5 sirens.", listenFor: ["A connected sound with no breaks", "Ease at the edges"], avoid: ["Forcing the top or bottom notes"],
  },
  {
    id: "rg-edges", title: "Scales at the edges", blocks: ["range"], levels: MID_UP, pathway: "any", intensity: "moderate", tool: pat("five-note-scale"),
    what: "Five-note scales starting a semitone higher each time, stopping one step before strain — then the same downward.",
    why: "Extends your comfortable range by small, safe increments.",
    how: ["Start well inside your comfortable range.", "Move up by semitones on “ee” or “oo”.", "Stop as soon as quality or ease drops."],
    reps: "One ascending and one descending series.", listenFor: ["Same quality on the top note as the bottom"], avoid: ["Pushing for one more note"],
  },
  {
    id: "rg-octave-slides", title: "Octave slides through the break", blocks: ["register", "range"], levels: MID_UP, pathway: "any", intensity: "moderate",
    what: "Slide an octave up and back on “oo”, passing through the area where your voice changes quality.",
    why: "Helps chest and head registers coordinate so the transition becomes smoother.",
    how: ["Start below your break.", "Slide up an octave lightly, then back down.", "Move the slide up by semitones."],
    reps: "6–8 slides.", listenFor: ["A gradual, not sudden, change of quality"], avoid: ["Pulling chest voice up", "Flipping abruptly into falsetto"],
  },
  {
    id: "west-vowel-mod", title: "Vowel modification on fifths", blocks: ["register", "tone-clarity"], levels: MID_UP, pathway: "western", intensity: "moderate",
    what: "Sing 1–5–1 patterns ascending, gradually narrowing bright vowels (“ah” toward “aw”, “ee” toward “ih”) as you rise.",
    why: "Vowel modification keeps higher notes balanced and free.",
    how: ["Start mid-range on “ah”.", "Ascend by semitones, letting the vowel round slightly as you go higher.", "Compare a modified and an unmodified top note."],
    reps: "2 ascending series.", listenFor: ["Easier, fuller top notes"], avoid: ["Spreading the mouth wide on high notes"],
  },
  /* ------------------------------ Tone clarity --------------------------- */
  {
    id: "tc-ng", title: "“Ng” to vowel", blocks: ["tone-clarity"], levels: ALL, pathway: "any", intensity: "gentle",
    what: "Sing “ng” (as in sing), then open into a vowel on the same pitch: “ng-ah”, “ng-ee”, “ng-oo”.",
    why: "Helps focus the tone and reduce excess breathiness by keeping the vibration efficient.",
    how: ["Hum on “ng” for two seconds.", "Open to “ah” without changing the buzz.", "Repeat with other vowels and pitches."],
    reps: "8–10 repetitions.", listenFor: ["The vowel keeping the focus of the “ng”"], avoid: ["Pushing the sound into the nose"],
  },
  {
    id: "tc-onsets", title: "Balanced onsets", blocks: ["tone-clarity"], levels: ALL, pathway: "any", intensity: "gentle",
    what: "Start single notes cleanly — not breathy (“h-ah”) and not glottal (a hard click) — on “ah”.",
    why: "A balanced onset sets up clear, efficient tone for the rest of the note.",
    how: ["Sing a breathy onset, then a hard one, to feel both extremes.", "Find the clean middle: the tone starts exactly with the air.", "Repeat on different pitches."],
    reps: "10 onsets.", listenFor: ["Instant, clear tone with no hiss or click"], avoid: ["Hard glottal attacks"],
  },
  /* ---------------------------------- Vibrato ---------------------------- */
  {
    id: "vb-pulses", title: "Pitch pulses toward free vibrato", blocks: ["vibrato"], levels: MID_UP, pathway: "western", intensity: "moderate", tool: TUNER,
    what: "Alternate slowly between a note and the semitone above, then speed up gradually until it becomes an even oscillation; then let go of control.",
    why: "Helps a natural vibrato emerge by loosening the hold on a straight, fixed pitch.",
    how: ["Alternate two notes slowly in even rhythm.", "Speed up toward about 5–6 per second.", "Hold a single note and let any natural movement happen."],
    reps: "4–5 rounds.", listenFor: ["An even, relaxed movement"], avoid: ["Shaking the jaw or larynx to fake vibrato"],
  },
  /* -------------------------------- Intonation --------------------------- */
  {
    id: "in-slow-phrase", title: "Slow-practice a song phrase", blocks: ["intonation", "song"], levels: ALL, pathway: "any", intensity: "moderate", tool: TUNER,
    what: "Take one phrase of your song and sing it at half speed, holding each important note while checking the pitch display.",
    why: "Slowing down reveals and fixes the notes that drift at full speed.",
    how: ["Choose a short phrase.", "Sing it slowly on “la”, holding each main note.", "Sing it with words at half speed, then full speed."],
    reps: "3–5 passes.", listenFor: ["Each held note centred"], avoid: ["Speeding up before it's accurate"],
  },
  {
    id: "hi-aroha", title: "Aroha–avaroha", blocks: ["intonation", "pitch-accuracy"], levels: ALL, pathway: "hindustani", intensity: "moderate", tool: pat("sargam-aroha-avaroha"),
    what: "Sing the ascending and descending scale of a thaat (start with Bilawal: S R G m P D N Ṡ) with the drone.",
    why: "Trains the shape and intonation of scales used in raag music.",
    how: ["Drone on.", "Sing aroha slowly, then avaroha.", "Repeat in Kalyan (tivra Ma) or Kafi (komal Ga, Ni) once secure."],
    reps: "3 rounds per thaat.", listenFor: ["Komal and tivra swaras placed precisely"], avoid: ["Rushing the descent"],
  },
  {
    id: "hi-alankar", title: "Alankar practice", blocks: ["intonation", "agility"], levels: MID_UP, pathway: "hindustani", intensity: "moderate", tool: pat("alankar-1"),
    what: "Patterned sequences such as S R G, R G m, G m P … ascending and descending.",
    why: "Alankars build accuracy, agility and fluency across the octave.",
    how: ["Drone on.", "Sing each three-note group evenly.", "Increase tempo only when every swara is clean."],
    reps: "2 alankars, 3 tempos each.", listenFor: ["Even rhythm and clear swaras"], avoid: ["Smudging swaras at speed"],
  },
  {
    id: "hi-meend", title: "Meend (glides)", blocks: ["intonation", "pitch-accuracy"], levels: MID_UP, pathway: "hindustani", intensity: "moderate", tool: DRONE,
    what: "Smooth glides between swaras — Sa to Ga, Pa to Sa — arriving precisely on the target.",
    why: "Meend is central to Hindustani expression and trains precise control of pitch movement.",
    how: ["Drone on.", "Glide slowly from Sa to Ga on “aa”, landing exactly.", "Try descending glides (Pa to Ga, Ṡ to Pa)."],
    reps: "8–10 glides.", listenFor: ["Arriving in tune, not overshooting"], avoid: ["Jerky starts to the glide"],
  },
  /* ---------------------------------- Agility ---------------------------- */
  {
    id: "ag-five-runs", title: "Five-note runs", blocks: ["agility"], levels: MID_UP, pathway: "any", intensity: "moderate", tool: pat("five-note-run"),
    what: "Sing 1-2-3-4-5-4-3-2-1 on “ah” or “la”, starting slowly and speeding up step by step.",
    why: "Builds the quick, accurate note changes needed for runs and ornaments.",
    how: ["Start slowly with every note distinct.", "Speed up in small steps.", "Move the pattern up by semitones."],
    reps: "3 tempos, 3 keys.", listenFor: ["Every note audible at speed"], avoid: ["Aspirating each note (“ha-ha”) unless intended"],
  },
  {
    id: "west-arpeggio", title: "Arpeggios", blocks: ["agility", "range"], levels: MID_UP, pathway: "western", intensity: "moderate", tool: pat("major-arpeggio"),
    what: "Major arpeggio 1-3-5-8-5-3-1 on “ah”, legato, moving up by semitones.",
    why: "Trains accurate leaps and smooth movement across a wider span.",
    how: ["Start mid-range.", "Sing legato, connecting each note.", "Ascend by semitones while it stays easy."],
    reps: "6–8 keys.", listenFor: ["The top note landing lightly and accurately"], avoid: ["Reaching up with the chin"],
  },
  {
    id: "hi-gamak", title: "Gamak practice", blocks: ["agility"], levels: ADV, pathway: "hindustani", intensity: "demanding", tool: DRONE,
    what: "Forceful oscillations between adjacent swaras in a controlled rhythm.",
    why: "Gamak develops power, control and the ornamental vocabulary of khayal.",
    how: ["Drone on.", "Oscillate S–R–S–R slowly, then G–m–G–m.", "Increase speed while keeping each swara distinct."],
    reps: "3 short sets; rest between.", listenFor: ["Rhythmic, controlled oscillation"], avoid: ["Throat pressure or jaw shaking"],
  },
  {
    id: "adv-melisma", title: "Melisma and complex runs", blocks: ["agility"], levels: ADV, pathway: "western", intensity: "demanding",
    what: "Practise a run from your repertoire (or a 9-note pentatonic run) slowly, in chunks, then in full.",
    why: "Clean melismas come from accuracy at slow tempo first.",
    how: ["Split the run into 3–4 note chunks.", "Sing each chunk slowly on “ah”.", "Join chunks and increase tempo gradually."],
    reps: "5–8 passes.", listenFor: ["Every note distinct and in tune"], avoid: ["Speeding up before it's clean"],
  },
  /* ------------------------- Articulation & posture ---------------------- */
  {
    id: "art-vowel-mirror", title: "Vowel shaping in a mirror", blocks: ["articulation"], levels: ALL, pathway: "any", intensity: "gentle", tool: { href: "/studio/visual", label: "Open the visual vowel exercise" },
    what: "Sing AH, EE, OO, EH and OH on one comfortable note while watching your mouth in a mirror or the camera view.",
    why: "Clear, distinct vowel shapes make words intelligible and help keep the tone balanced.",
    how: ["Sing each vowel for four counts.", "Notice the jaw dropping for AH and OH, lips rounding for OO, a gentle spread for EE.", "Repeat, keeping the shapes relaxed rather than exaggerated."],
    reps: "3 rounds of the five vowels.", listenFor: ["Each vowel sounding distinct", "No change of pitch between vowels"], avoid: ["Forcing the mouth into extreme shapes", "Pulling the corners of the mouth back hard on EE"],
  },
  {
    id: "art-jaw-release", title: "Jaw and tongue release", blocks: ["articulation", "posture", "warmup"], levels: ALL, pathway: "any", intensity: "gentle",
    what: "Gentle massage of the jaw hinge, then easy “ya-ya-ya” and “la-la-la” on a comfortable note with a loose, dropping jaw.",
    why: "Releases habitual jaw and tongue holding that can restrict resonance and articulation.",
    how: ["Massage just in front of the ears in small circles for 20 seconds.", "Let the jaw hang open; sing slow “ya-ya-ya” moving only the tongue.", "Then “la-la-la” with a loose jaw."],
    reps: "2 minutes total.", listenFor: ["Easy, unforced movement", "Sound staying steady while the jaw moves"], avoid: ["Clenching between repetitions"],
  },
  {
    id: "po-alignment", title: "Alignment & shoulder release", blocks: ["posture", "warmup"], levels: ALL, pathway: "any", intensity: "gentle",
    what: "Stand or sit tall: feet grounded, knees soft, shoulder rolls and a gentle neck release, then a few low, easy breaths.",
    why: "Balanced alignment lets the breath work without the shoulders lifting or the neck tightening.",
    how: ["Roll the shoulders back and down five times.", "Let the head float level — chin neither raised nor tucked.", "Breathe in low, feeling the belly and sides expand, shoulders still."],
    reps: "1–2 minutes before singing.", listenFor: ["Breath that's quiet and low"], avoid: ["Raising the shoulders on the inhale", "Lifting the chin for high notes"],
  },
  /* --------------------------------- Song -------------------------------- */
  {
    id: "song-apply", title: "Song application", blocks: ["song"], levels: ALL, pathway: "any", intensity: "moderate",
    what: "Sing a song (or a section of one), applying today's focus — for example, steadier long notes or cleaner pitch.",
    why: "Exercises only pay off when the coordination carries into real music.",
    how: ["Choose a section that challenges today's focus area.", "Sing it once, noticing that area.", "Sing it again, applying what you practised."],
    reps: "2–3 run-throughs.", listenFor: ["Today's focus showing up in the song"], avoid: ["Singing louder than comfortable"],
  },
  {
    id: "hi-alaap", title: "Alaap / bandish application", blocks: ["song"], levels: ALL, pathway: "hindustani", intensity: "moderate", tool: DRONE,
    what: "A short alaap in a raag you know, or the sthayi of a bandish, with the drone.",
    why: "Applies swara accuracy and steadiness to musical phrasing.",
    how: ["Drone on.", "Begin a slow alaap around Sa and mandra swaras.", "Expand gradually; then sing the sthayi."],
    reps: "One alaap and two passes of the sthayi.", listenFor: ["Phrases resolving cleanly to Sa"], avoid: ["Rushing into taar saptak"],
  },
  {
    id: "adv-performance", title: "Performance phrasing", blocks: ["song"], levels: ADV, pathway: "any", intensity: "moderate",
    what: "Shape one song section for expression: plan dynamics, breath points and emphasis, then perform it as if for an audience.",
    why: "Advanced technique is in service of expression; planning phrasing integrates everything.",
    how: ["Mark breaths and dynamic shape on the lyric.", "Sing once exaggerating the shape.", "Sing again at a natural performance level."],
    reps: "3 run-throughs.", listenFor: ["Contrast and intention in each phrase"], avoid: ["Losing pitch or breath control for effect"],
  },
];

export function findExercise(id: string): PracticeExercise | undefined {
  return LIBRARY.find((e) => e.id === id);
}
