@AGENTS.md

# VocalIQ — guide for Claude Code sessions

AI-powered personal vocal coach. Browser-based assessment (microphone + optional camera) → vocal profile with confidence levels → personalised training routines → progress tracking. Full product/architecture rationale: `docs/ARCHITECTURE.md`. Read it before major work.

## Non-negotiable product rules

1. **No fake data.** Never generate random/simulated scores, pitches or charts. If a value wasn't measured, show "—" or "not enough data". Decorative illustrations must be labelled as illustrations.
2. **Unbuilt features are labelled.** Feature availability lives in `src/lib/features.ts`. Flip a status to `available` only once the feature is implemented and tested. UI status badges read from it.
3. **Privacy.** Mic/camera open only from an explicit user gesture; every capture registers with `MediaActivity` so the global red "live" bar shows; capture stops on unmount and when the tab is hidden. Nothing is recorded or uploaded unless the user explicitly saves it. AI services receive structured measurements only — never raw audio/video.
4. **Honest claims.** Acoustic features are *indicators*, not diagnoses. Never claim to see internal anatomy (tongue root, soft palate, vocal folds). No voice-type classification (tenor/soprano…) from a single recording. Always include rest/safety guidance; never recommend singing through pain.
5. **User's own tonic.** Hindustani features use the user-selected Sa (`profile.saMidi`); never assume a fixed tonic. Cents vs. equal temperament are a reference, not an error, in sargam mode.

## Stack

- Next.js 16 (App Router, Turbopack, `cacheComponents` on) — this version differs from older Next; check `node_modules/next/dist/docs/` before using unfamiliar APIs.
- React 19, TypeScript strict, Tailwind CSS v4 (tokens in `src/app/globals.css` `@theme`), `motion` (Framer Motion) for transitions, `lucide-react` icons.
- Audio: Web Audio API, AudioWorklet capture (`public/worklets/capture-processor.js`), `pitchy` (McLeod Pitch Method), `fft.js` for tone spectra (custom F0-aware features; Meyda deliberately not used).
- Camera (Phase 3): MediaPipe Tasks Vision (Face/Pose Landmarker), lazy-loaded.
- Persistence: local-first `localStorage` (`src/lib/storage/local-store.ts`); optional Supabase accounts with consented sync (`src/lib/cloud/`, applied migrations in `supabase/migrations/`: one RLS-protected `user_data` row per user plus private `analytics` views, including `result_agreement` from singers' "did this match?" feedback; `public.tester_feedback` is insert-only from the `/feedback` form and read through `analytics.tester_feedback`).
- Tests: Vitest (`npm test`) for pure modules.

## Layout

```
src/
  app/
    layout.tsx                 fonts, MediaActivityProvider
    onboarding/page.tsx        full-screen onboarding (no shell)
    (studio)/layout.tsx        AppShell (sidebar / mobile bars / live-capture bar)
    (studio)/page.tsx          Dashboard (DashboardView)
    (studio)/{assessment,voice,studio,routine,progress,settings}/
  components/
    shell/                     AppShell, nav config, LiveCaptureBar, Wordmark
    ui/                        primitives (Button, Card, Pill, StatusBadge, EmptyState…), FeatureList
    media/                     MediaActivity registry, MicCheck, CameraCheck, visualizers (Waveform, LevelMeter, PitchCurve, PianoStrip)
    studio/                    LiveTuner, DronePanel
    exercises/                 PitchMatch/Sustain/Range bodies (shared mic + onComplete) and standalone pages, shared parts, useTakeRecorder, useNotation, RecentResults
    assessment/                AssessmentRunner (guided flow) and assessment-only steps (room, speaking, song)
    camera/                    VisualExercise (MediaPipe vowel/posture exercise)
    routine/                   RoutineView, Timer, useTodayRoutine
    progress/                  TrendChart (single-series, hover + table view)
    voice/                     VoiceView, ProfileView, CoachPanel, MeasuredSoFar
    onboarding/                Choice cards/chips
  hooks/                       useMicrophone (+useEngineSnapshot), useCamera, useStore (profile/equipment)
  lib/
    audio/                     notes (math, sargam), pitch (PitchTracker, trackPitch), level, mic (MicSession + worklet), engine (AnalysisEngine: per-chunk F0, takes), tone (reference note, Drone, playSamples)
    analysis/                  pure metrics over PitchFrame[] (+ samples for tone): segments, stats, sustain, vibrato, tone, match, range, confidence
    exercises/                 catalog (coaching content), types (saved results), interpret (plain-language rules), history, build
    camera/                    CameraSession, landmarks (lazy MediaPipe loader), metrics (face/pose geometry), tongue (experimental), analysis (vowel summary)
    coach/                     schema (Zod contract + grounding), payload (no PII), server (Claude call, rate limit)
    routine/                   library (37 exercises), generate (deterministic routine)
    progress/                  compare (assessment comparison), aggregate (weekly/monthly)
    assessment/                plan (steps), types (AssessmentRecord), profile (buildProfile, focus areas), plan-notes (safe targets)
    profile/types.ts           UserProfile + option lists
    storage/local-store.ts     versioned keys (profile, equipment, results, assessments, practice, coach), read/write/subscribe/clearAll
  app/api/coach/route.ts       server route for the AI coach (key from env; GET = configured?)
    features.ts                feature status registry
```

## Conventions

- `lib/` is framework-free TypeScript; anything in `lib/audio` that's pure must have Vitest coverage in `__tests__/`.
- Pages are server components where possible (export `metadata`), rendering a `*View.tsx` client component when they need browser state.
- Read browser storage only through `useSyncExternalStore` hooks in `hooks/useStore.ts` (`undefined` = not hydrated, `null` = empty) to avoid hydration mismatches.
- Canvas visualisers draw from engine state in their own rAF loop (`useCanvasLoop`); React readouts subscribe via `useEngineSnapshot` (throttled). Don't push per-frame data through React state.
- Engine frame time `t` is the audio sample clock (seconds of audio since start), not wall-clock time. Frames are evenly spaced (hop 512).
- New metrics go in `lib/analysis/` as pure functions of `PitchFrame[]` with Vitest tests using synthetic contours (`__tests__/helpers.ts`) and, where relevant, synthetic audio through `trackPitch`.
- Every displayed result needs a `Confidence` from `assessConfidence` and plain-language text from `lib/exercises/interpret.ts`. Saved results store metrics + recording conditions, never audio.
- Reference tones play through speakers: never analyse frames captured while one is playing (start ≥250 ms after it ends) unless the user is on headphones.
- Use design tokens (`ink-*`, `paper*`, `brass`, `tune`/`warn`/`off` for measurement meaning, `rec` for live capture). One accent colour; no gradients; serif (`font-display`) for headings, mono for numbers (`tabular`).
- Mic constraints keep `echoCancellation/noiseSuppression/autoGainControl` **off** — they corrupt measurements.
- Storage keys are versioned (`vocaliq:v1:*`); bump and migrate if a schema changes.
- Copy uses British English (practise/practice, colour) to match the spec.

## Commands

```bash
npm run dev        # http://localhost:3000
npm test           # vitest (pure audio modules)
npm run lint
npm run build
VOCADITO_DIR=/path/to/vocadito npm run validate   # real-singer validation → docs/validation/
```

E2E (Playwright, against a running build): `python3 scripts/make-test-voice.py`, then `BASE_URL=http://localhost:3000 node scripts/e2e-<smoke|exercises|assessment|camera|conditions|qa|account|patterns|feedback>.cjs` (feedback submits a real row tagged "E2E TEST" — delete it afterwards) (patterns needs `python3 scripts/make-test-pattern.py`; realworld needs `QUIET_WAV`) — see docs/QA.md for what each covers and how test media are made. They launch Chromium with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream --use-file-for-fake-audio-capture=test-results/voice220.wav` (A3 with 5.5 Hz ±15¢ vibrato) so the real worklet pipeline is exercised, and assert on measured output. Use exact button names in selectors: the global live bar has a “Stop all” button.

## Validation on real voices

`validation/vocadito.validation.ts` runs the real pitch tracker, note segmentation and song intonation code on the vocadito dataset (40 real singers, hand annotations; download `vocadito.zip` from https://zenodo.org/records/5578807) and rewrites `docs/validation/vocadito.{md,json}`; the /science page reads the JSON. Tone and vibrato: `validation/vocalset.validation.ts` (app code on VocalSet, https://zenodo.org/records/1442513; only `arpeggios/{straight,breathy,belt,vibrato}`, `long_tones/straight`, `excerpts/` are needed) writes per-note JSON, then `python3 -I validation/vocalset_praat.py <VocalSet FULL> <that json> docs/validation` (needs `pip install praat-parselmouth numpy`) adds Praat reference values and statistics → `docs/validation/vocalset.{md,json}`. Camera: `node validation/camera/run.cjs <videoDir> <out.json> [scale]` runs the app's own `loadVision` + `faceFrameMetrics` in headless Chromium on video frames (Lombard GRID front videos, https://zenodo.org/records/3736465), then `python3 -I validation/camera/analyse.py <out.json> <alignment dir> docs/validation [half-scale.json] [dlib.json]` → `docs/validation/camera.{md,json}`; `validation/camera/stream-test.cjs` checks a long live-camera session. Re-run the relevant one after changing anything in `lib/camera/`, or in `lib/audio/pitch.ts`, `lib/analysis/{segments,song,sequence,sustain,vibrato,tone}.ts`, and don't change a threshold without checking the effect there. In-app, saved results carry the singer's "did this match?" verdict (`result.feedback`), aggregated in the private `analytics.result_agreement` view.

## Status / next steps

Phases 1 and 2 done: worklet capture, take recording/playback, pitch matching, sustained note + vibrato + tone features, range glide, confidence model, saved-results history, Progress trend charts, My Voice "measured so far". Tone metrics are microphone-dependent — always present the same-mic caveat. Next, in order (see docs/ARCHITECTURE.md §8): real-voice validation corpus → guided assessment runner chaining exercises → tessitura → vocal profile → rule-based routine → LLM coach (`/api/coach`, key server-side) → camera landmarks (Phase 3).
