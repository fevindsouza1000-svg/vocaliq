# VocalIQ — Technical Proposal & Architecture

_Status: Phase 1 complete, Phase 2 started (live pitch). Last updated 2026-12-19._

## 1. Product analysis

VocalIQ has two connected halves:

1. **Assessment** — structured exercises → measured features (pitch, stability, vibrato, range, tone correlates, visible mouth/posture) → a vocal profile in which every metric has a confidence level.
2. **Training** — the profile + user context (experience, style, goals, time, history) → a prioritised daily routine → practice sessions that are themselves measured, feeding progress tracking and the next routine.

The hard requirement that shapes everything: **no fabricated numbers**. Each output must trace back to a measurement, and the UI must say "not enough data" or "not built yet" instead of guessing. The architecture therefore separates _measurement_ (deterministic signal processing, testable) from _interpretation_ (rules + LLM, operating only on structured measurements).

## 2. Architecture

```
┌──────────────────────── Browser (all capture & analysis) ────────────────────────┐
│                                                                                    │
│  Capture layer        Analysis layer (pure TS, unit tested)     Exercise layer    │
│  ─────────────        ─────────────────────────────────────     ──────────────    │
│  MicSession  ───────▶ AnalysisEngine (rAF loop)                 Exercise runner   │
│  (getUserMedia,       ├─ PitchTracker (MPM via pitchy)          (instructions,    │
│   processing OFF)     ├─ level / noise floor / clipping          reference audio, │
│                       ├─ [P2] stability, vibrato, onset          record, score)   │
│  CameraSession ─────▶ ├─ [P2] tone features (Meyda: centroid,                     │
│  (on explicit start)  │       HNR, flatness, rolloff)          ─▶ ExerciseResult  │
│                       └─ [P3] FaceLandmarker / PoseLandmarker      (structured)   │
│                                                                                    │
│  MediaActivity registry → global "mic/camera live" bar with Stop all              │
│  Repository (local-first) → localStorage now; IndexedDB for recordings (opt-in)   │
└──────────────────────────────────────┬────────────────────────────────────────────┘
                                       │ structured JSON only (no raw media)
                    ┌──────────────────▼───────────────────┐
                    │ Next.js route handlers (server)      │
                    │  /api/coach  → LLM (key server-side) │
                    │  Supabase (auth, Postgres + RLS,     │
                    │  private storage) — opt-in sync      │
                    └──────────────────────────────────────┘
```

### Key decisions (with reasoning)

| Decision | Reasoning |
|---|---|
| **Next.js App Router + client-side analysis** | Audio/video never need to leave the device for measurement; latency is lower and privacy is stronger. Server routes are used only for LLM calls and optional sync. |
| **Local-first storage, accounts optional** | Spec requires use without an account. `lib/storage/local-store.ts` defines the repository; a Supabase adapter implements the same shape later. |
| **McLeod Pitch Method (`pitchy`)** for F0 | Robust for voice, returns a clarity score used to reject unvoiced frames rather than guess. Tested against synthetic voiced signals (±5 cents, 82–990 Hz). Main-thread rAF at 2048 samples is cheap enough; move to an AudioWorklet if we need every hop (vibrato analysis needs ~100 Hz frame rate — see §6). |
| **Meyda for tone features** (Phase 2) rather than Essentia.js | Meyda is small, pure JS, covers spectral centroid/flatness/rolloff/MFCC. Essentia.js (WASM, ~2 MB, AGPL) is reserved for features Meyda lacks, behind a lazy import, after a licence review. |
| **MediaPipe Tasks Vision** (Phase 3) | Face Landmarker (478 points + blendshapes like `jawOpen`, `mouthFunnel`) and Pose Landmarker run in-browser via WASM/WebGPU. Lazy-loaded only on visual steps. |
| **LLM interprets, never measures** | The coach receives a JSON summary (metrics + confidence + context) and returns structured routine/observations validated against a schema and an exercise library. It cannot invent measurements because it never sees raw media and its output is constrained to known exercise IDs. |
| **Rules engine before LLM** | Routine generation works deterministically from profile weaknesses → exercise priorities; the LLM adds explanation and personalisation. The app still works if the LLM is unavailable. |
| **Feature registry (`lib/features.ts`)** | Single place declaring what is available / planned; the UI renders status badges from it, so unbuilt features are never presented as working. |

### Module boundaries

- `lib/audio/*` — pure signal processing + Web Audio wrappers. No React.
- `lib/camera/*` — camera session; landmark analysis modules in Phase 3.
- `lib/assessment/*` — exercise definitions, scoring, confidence model.
- `lib/coach/*` (P4) — prompt building, schema validation, rule-based fallback.
- `lib/storage/*` — repository interface + adapters.
- `hooks/*` — React bindings (capture lifecycle, store subscriptions).
- `components/*` — UI; visualisers draw from engine state on their own rAF loop.

## 3. Reliable with current browser technology

- Microphone capture with voice processing disabled; level, clipping, noise floor. **(done)**
- Real-time F0, note name, cents deviation, sargam relative to user Sa. **(done)**
- Reference tones and a drone via Web Audio. **(done)**
- Pitch-matching accuracy, sustained-note stability (SD in cents), drift, sharp/flat bias.
- Vibrato rate (Hz) and extent (cents) from F0 contour on held notes.
- Observed range across exercises; comfortable tessitura from accuracy/stability per pitch band.
- Phrase length, pauses, intensity contour; breath-noise _indicators_ (broadband energy between phrases).
- Spectral centroid ("brightness"), spectral tilt, HNR/CPP-style harmonicity, jitter/shimmer approximations — as acoustic correlates.
- Face landmarks: mouth opening ratio, jaw displacement, lip spread/rounding, symmetry, head pose; pose: shoulder elevation, head-forward posture.
- Local storage, opt-in recording to IndexedDB, Supabase sync with RLS.

## 4. Needs advanced models or specialist research

- **Register (chest/head/mix) classification** — no reliable off-the-shelf model; needs labelled data. Initially report only _observable_ events (sudden pitch/timbre discontinuities at consistent pitches = likely transition zone).
- **Nasality** — acoustic nasality measures (e.g. low-frequency energy ratio, anti-formants) are noisy without nasometers; present as low-confidence indicators only.
- **Formant tracking on singing voice** (resonance, vowel modification) — LPC formant tracking breaks down at high F0 (harmonics too sparse above ~500 Hz). Usable for speech/low notes, unreliable for sopranos.
- **Breath support** — cannot be measured acoustically; only inferred via phrase length/intensity stability.
- **Tongue tracking** — no production model for tongue segmentation in consumer video (see §5).
- **Vocal health** — out of scope; never diagnose.
- **Gamak/meend quality scoring** — requires style-specific models and expert-labelled references; Phase 5+ research.

## 5. Limits of camera-based mouth & tongue analysis

- MediaPipe Face Landmarker tracks the **lips and face surface only**. It has no tongue landmarks; `tongueOut` is a coarse blendshape for a protruding tongue, not a position measurement.
- The tongue is visible only partially (tip, sometimes the front of the body) on open vowels like AH with good frontal lighting. On EE/OO it is usually hidden by teeth and lips.
- Any tongue analysis would require a custom segmentation step on the mouth region (colour/texture inside the inner-lip contour), which is sensitive to lighting, skin tone, teeth visibility and camera quality. We'll treat it as **experimental**: report "tongue tip visible / not visible" and relative visible area across vowels, with explicit "not visible — no reading" states. We will never infer tongue root, soft palate, larynx or vocal-fold behaviour.
- Jaw tension is not directly visible; we can only observe **movement patterns** (excessive or restricted jaw displacement, lateral jaw shift, head jutting) that teachers associate with tension.
- Results depend on framing, lighting and camera angle; every visual metric carries a tracking-quality confidence and is suppressed when tracking is poor.

## 6. Biggest technical challenges

1. **Measurement robustness across devices** — laptop mics, AGC on some platforms that can't be disabled, Bluetooth latency/codec artefacts, room reverb. Mitigation: equipment check, noise floor stored with each assessment, confidence model, comparing only like-for-like sessions.
2. **Octave errors and unvoiced frames** in pitch detection, especially breathy or very high voices. Mitigation: clarity gating, median smoothing, continuity constraints, test corpus of real recordings.
3. **Frame rate for vibrato** — rAF ≈ 60 Hz is borderline for 5–7 Hz vibrato extent estimation; move pitch to an **AudioWorklet** with a fixed hop (~10 ms).
4. **Confidence model** — deciding when data is insufficient (e.g. < 2 s voiced audio, noise floor > −45 dBFS, clipping). Must be explicit and testable.
5. **LLM grounding** — keeping coaching tied to measurements: strict JSON schema, exercise-library IDs, rule-based fallback, never send raw media.
6. **Hindustani intonation** — shruti positions legitimately differ from equal temperament; show cents as reference, not error, and allow per-raag targets later.
7. **Mobile Safari** — AudioContext unlock rules, MediaPipe performance, camera + mic simultaneously.

## 7. MVP roadmap

| Phase | Scope | Exit criteria |
|---|---|---|
| **1 Foundation** ✅ | Project structure, design system, responsive shell, onboarding, dashboard, mic & camera permission flows, live-capture indicator, local storage, feature registry | Builds, lints, unit tests pass; manual E2E with fake devices |
| **2 Audio analysis** (started) | ✅ live pitch + curve + reference tones + drone. Next: AudioWorklet pitch, pitch-matching exercise, sustained-note stability, vibrato, range, Meyda tone features, recording/playback (in-memory, opt-in save) | Accuracy validated on synthetic + recorded corpus; metrics with confidence |
| **3 Camera analysis** | Face Landmarker + Pose Landmarker, mouth/jaw metrics per vowel, posture, experimental visible-tongue detection | Works in good & poor lighting with honest suppression |
| **4 Assessment & profile** | Guided 10-step assessment runner, result aggregation, confidence model, vocal profile page, `/api/coach` LLM interpretation | Profile renders only measured fields; LLM output schema-validated |
| **5 Training & progress** | Exercise library (Beginner/Intermediate/Advanced/Hindustani/Western), routine generator, timers, completion, progress charts, comparison, optional Supabase sync | Routine changes with different assessment inputs |
| **6 QA** | Device matrix, noise/lighting tests, accessibility, performance | Documented test report |

## 8. Recommended implementation order (next steps)

1. Move pitch tracking into an AudioWorklet (fixed hop) — foundation for vibrato & stability.
2. Exercise runner abstraction (instructions → reference → capture → analyse → result) with in-memory recording + playback.
3. Pitch-matching and sustained-note exercises + their metrics and confidence.
4. Range estimation from scale exercise.
5. Meyda tone features.
6. Assessment runner wiring steps 2–8 (microphone-only path first).
7. Vocal profile page from real results; then rules-based routine; then LLM coach.
8. Camera landmarks (Phase 3) slot into the same runner.

## 9. Data model (planned cloud schema)

See `supabase/schema.sql`. Tables: `profiles`, `assessments` (equipment context + summary JSON), `exercise_results` (metrics + confidence), `routines`, `practice_sessions`, `recordings` (opt-in, private bucket). All with RLS `auth.uid() = user_id`.
