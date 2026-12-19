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
- Audio: Web Audio API, `pitchy` (McLeod Pitch Method). Planned: Meyda (tone features), AudioWorklet pitch.
- Camera (Phase 3): MediaPipe Tasks Vision (Face/Pose Landmarker), lazy-loaded.
- Persistence: local-first `localStorage` (`src/lib/storage/local-store.ts`); Supabase planned (`supabase/schema.sql`, not applied).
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
    onboarding/                Choice cards/chips
  hooks/                       useMicrophone (+useEngineSnapshot), useCamera, useStore (profile/equipment)
  lib/
    audio/                     notes (math, sargam), pitch (PitchTracker), level, mic (MicSession), engine (AnalysisEngine rAF loop), tone (reference note, Drone)
    camera/                    CameraSession
    assessment/plan.ts         the 10 assessment steps + required features
    profile/types.ts           UserProfile + option lists
    storage/local-store.ts     versioned keys, read/write/subscribe/clearAll
    features.ts                feature status registry
```

## Conventions

- `lib/` is framework-free TypeScript; anything in `lib/audio` that's pure must have Vitest coverage in `__tests__/`.
- Pages are server components where possible (export `metadata`), rendering a `*View.tsx` client component when they need browser state.
- Read browser storage only through `useSyncExternalStore` hooks in `hooks/useStore.ts` (`undefined` = not hydrated, `null` = empty) to avoid hydration mismatches.
- Canvas visualisers draw from engine state in their own rAF loop (`useCanvasLoop`); React readouts subscribe via `useEngineSnapshot` (throttled). Don't push per-frame data through React state.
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
```

E2E smoke test pattern (Playwright, not committed as a suite yet): launch Chromium with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream --use-file-for-fake-audio-capture=<voice.wav>` to feed a known pitch into the real pipeline.

## Status / next steps

Phase 1 done; Phase 2 started (live pitch, reference tones, drone). Next, in order: AudioWorklet pitch with fixed hop → exercise runner (instruction → reference → capture → analyse → result, in-memory recording + playback) → pitch-matching & sustained-note metrics with confidence → range → Meyda tone features → assessment runner → profile → rule-based routine → LLM coach (`/api/coach`, key server-side) → camera landmarks.
