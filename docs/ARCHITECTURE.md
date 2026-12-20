# VocalIQ — Technical Proposal & Architecture

_Status: all six roadmap phases implemented and tested with synthetic media (see docs/QA.md). Outstanding: validation with real singers and devices, register detection. Accounts with consent-based cloud sync and the pattern player (agility) are built. Last updated 2026-12-20._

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
│  CameraSession ─────▶ ├─ [P2] tone features (fft.js: HNR,                          │
│  (on explicit start)  │       H1–H2, ring, centroid)          ─▶ ExerciseResult  │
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
| **McLeod Pitch Method (`pitchy`)** for F0 | Robust for voice, returns a clarity score used to reject unvoiced frames rather than guess. Tested against synthetic voiced signals (±5 cents, 82–990 Hz). |
| **AudioWorklet capture, fixed 512-sample hop** (Phase 2) | Screen-refresh (rAF) analysis gave ~60 uneven frames/s. The worklet (`public/worklets/capture-processor.js`) posts raw chunks; the engine runs F0 on every chunk (≈94 evenly spaced frames/s at 48 kHz) and can keep a take's samples in memory for playback. Frame time is the sample clock, not wall time. |
| **Exercise metrics as pure functions of the F0 track** | `lib/analysis/*` takes `PitchFrame[]` and returns metrics; unit tested with synthetic contours and synthetic audio. The UI only orchestrates capture and displays results. |
| **Custom tone features on `fft.js`** (Phase 2) instead of Meyda/Essentia.js | The useful voice-quality measures (H1–H2, harmonicity) need the tracked F0, which Meyda doesn't use; Meyda would only add centroid/flatness. `fft.js` was already in the tree via `pitchy`, so it's now a direct dependency and adds no weight. Essentia.js (WASM, ~2 MB, AGPL) stays out unless a later feature needs it, after a licence review. |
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
| **2 Audio analysis** ✅ | Live pitch, reference tones, drone, AudioWorklet capture, in-memory take recording/playback, pitch-matching / sustained-note / range-glide exercises with confidence, tone features (harmonicity, H1–H2, ring, brightness, loudness steadiness), saved-results history and trend charts. Outstanding: validation on a corpus of real recordings | Accuracy validated on synthetic + recorded corpus; metrics with confidence |
| **3 Camera analysis** ✅ | Self-hosted Face + Pose Landmarker, vowel shapes, jaw drop, symmetry, head movement, visible tension, shoulder rise/tilt, experimental visible-tongue colour estimate | Works in good & poor lighting with honest suppression |
| **4 Assessment & profile** ✅ | Guided assessment (room, speech, vowel, pitch match, range, held notes, optional camera, song), vocal profile with confidence/evidence, comfortable-range estimate, opt-in AI coach (`/api/coach`, Claude Opus 5.5, structured output, grounding filter) | Profile renders only measured fields; LLM output schema-validated |
| **5 Training & progress** ✅ (sync pending) | 37-exercise library, deterministic routine generator with gentle mode and rest, timers, completion, streaks, trend and weekly/monthly charts, assessment comparison with not-comparable rules. Supabase sync still planned | Routine changes with different assessment inputs |
| **6 QA** ✅ (automated) | Noise/lighting tests, axe accessibility, mobile overflow, lazy loading — docs/QA.md. Real-device matrix pending | Documented test report |

## 8. Recommended implementation order (next steps)

Done in Phase 2: worklet capture, take recording/playback, pitch matching, sustained note + vibrato, tone features, range glide, confidence model, results history.

1. Record a corpus of real voices and faces (voice types, styles, skin tones, laptop/USB/Bluetooth mics, quiet vs noisy rooms) and tune thresholds in `confidence.ts`, `interpret.ts`, `profile.ts`, `compare.ts` and the camera summary against hand labels; repeat-test the same singers to set true smallest-meaningful-change values.
2. Real-device testing: Safari/iOS, Firefox, Android.
3. ~~Agility measurement~~ — done: `lib/analysis/sequence.ts` segments held notes and aligns them to the played pattern (Needleman–Wunsch, octave-tolerant); a note is a hit within ±50¢. Used by `/studio/patterns` and the assessment's five-note-run step.
4. ~~Optional account and Supabase sync~~ — done (`supabase/migrations/`). Opt-in recording storage is not built.
5. Register-transition research (timbre/pitch discontinuities at consistent pitches).

## 8a. Phase 2 measurement definitions & known biases

| Metric | Definition | Known limits |
|---|---|---|
| Pitch-match error | Mean \|cents\| vs target over steady state (after settling + 200 ms), octave-folded | Reference must not be picked up by mic: analysis starts 250 ms after the reference ends |
| Settling time | From first clear pitch to the first moment pitch stays within ±50¢ for 200 ms | — |
| Tendency | Sharp/flat when ≥3 scored notes, \|mean\| ≥10¢ and ≥70% share the sign | — |
| Phonation | Longest voiced segment, gaps ≤120 ms bridged | An *indicator* of breath management, not a measurement of it |
| Stability | SD of the slow contour (two 0.5 s boxcars ≈ 1 s triangular) around its linear trend | — |
| Drift | Slope of that linear trend, cents/s | — |
| Vibrato | Hysteresis zero-crossings of contour − slow contour in 3–9 Hz; requires ≥3 cycles, ≥8¢ extent, autocorrelation ≥0.3 | **Extent under-reads by ~5–10% near 6 Hz** because the 43 ms pitch window averages the F0 modulation (E2E: true ±15¢ read as ±13¢). Rate is unbiased. |
| Harmonicity (HNR) | Median of 10·log10(r/(1−r)) with r = pitch-detector clarity, over the sustained core | Only frames the detector accepted (clarity ≥ 0.9) are used, so very breathy voices read high. Lowered by room noise and reverb |
| H1–H2 | Median dB difference of the 1st and 2nd harmonic peaks (Hann, 2048 window, 8192 zero-padded FFT) | Strongly vowel- and pitch-dependent (F1 near H2 boosts H2); microphone response matters |
| Ring | Power 2–4 kHz relative to 50 Hz–2 kHz, dB; below −60 dB shown as "no measurable energy" | Microphone-dependent (Bluetooth mics band-limit); compare same mic only |
| Brightness | Magnitude-weighted spectral centroid 80 Hz–8 kHz | Rises with pitch and with bright vowels; compare same note & vowel |
| Loudness steadiness | SD of frame RMS level (dB) over the core | Mic distance changes look like loudness changes |
| Observed range | Min/max of a 100 ms rolling median within ≥300 ms voiced segments, clarity ≥0.93 | One take; not tessitura and never a voice type |

## 8b. Later decisions

| Decision | Reasoning |
|---|---|
| **Guided assessment reuses exercise bodies** | Exercises take a shared mic and an `onComplete`; the assessment chains them, so standalone and assessed measurements are identical. The mic is turned off during the camera step. |
| **Profile is rules, not the LLM** | `buildProfile` is deterministic and tested; every item carries confidence and evidence; focus priorities are boosted by goals and scaled down at low confidence. The AI coach only explains it. |
| **Routine generator is deterministic** | Same inputs and date → same routine (testable); rotation by date and yesterday's practice keeps variety; beginners never get demanding exercises; "tired voice" gentle mode. |
| **AI coach: Claude Opus 5.5 via server route** | Structured output (Zod) + server-side refusal fallback; payload is summarised measurements only (no name, ids or media), previewable, consent-gated, size-limited and rate-limited; reply priorities filtered to measured focus areas. Works without a key (panel says it's not configured). |
| **MediaPipe self-hosted** | WASM and models are fetched at build into `public/mediapipe` (gitignored) so browsers never contact a third-party CDN; lazy-loaded only on camera pages; GPU with CPU fallback. |
| **Tongue: experimental colour estimate** | MediaPipe has no tongue landmarks (the blendshape set omits `tongueOut`), so visible tissue inside the open mouth is classified relative to the singer's cheek colour; null when the opening is small or light poor. Never inferred behind the teeth. |
| **Comparisons refuse rather than guess** | Different room-noise class or low confidence → not comparable; tone needs the same microphone; changes below a smallest-meaningful-change threshold are "no clear change". |

## 9. Data model (planned cloud schema)

See `supabase/migrations/`. One table, `public.user_data` (one row per consenting user: profile, assessments, results, practice as JSON; RLS `auth.uid() = user_id`; size limits), a `delete_my_account()` function, and views in the private `analytics` schema (`users`, `assessments`, `daily_activity`, `result_feedback`, `result_agreement`). No audio or video is ever stored.
