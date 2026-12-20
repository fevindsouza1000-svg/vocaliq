# VocalIQ — QA report (Phase 6)

_Last run: 2026-12-19, production build, headless Chromium (Playwright) with fake media devices._

## Automated suites

| Suite | What it proves | Result |
|---|---|---|
| `npm test` (Vitest, 127 tests) | Pitch detection, engine framing, every analysis metric (sustain, vibrato, tone, match, range, speech, song), confidence model, profile builder, routine generator, coach payload/grounding/server logic (injected client), comparisons, camera geometry, tongue classifier, visual summary | ✅ pass |
| `npm run lint` | ESLint incl. React rules (no impure render) | ✅ clean |
| `npm run build` | Next.js 16 production build with Cache Components | ✅ |
| `scripts/e2e-smoke.cjs` | Onboarding → equipment checks → live pitch (220 Hz input reads 218–222 Hz) → drone → capture stops on navigation → data deletion | ✅ |
| `scripts/e2e-exercises.cjs` | Three measured exercises through the real AudioWorklet pipeline: vibrato 5.5 Hz ±13¢ (input ±15¢), H1–H2 6.0 dB (expected 6.02), pitch-match offsets exactly 0/−200/−400/−500/+200¢ | ✅ |
| `scripts/e2e-assessment.cjs` | Full guided assessment → profile (speaking pitch A3, no comfortable range claimed from one accurate note, low confidence in a noisy room, pitch accuracy top focus) → routine built from it → timer and completion | ✅ |
| `scripts/e2e-camera.cjs` | Self-hosted MediaPipe loads with **no external requests**; no-face video blocks the exercise; with a face video the five-vowel exercise runs and a still face is flagged as undifferentiated vowels; camera turns off afterwards | ✅ |
| `scripts/e2e-conditions.cjs` | Noisy room (≈12 dB SNR): classified "noisy", pitch still A3, vibrato still 5.5 Hz, confidence **Low**. Poorly lit face: tracked, but experimental tongue reading says "No reading" | ✅ |
| `scripts/e2e-qa.cjs` | axe WCAG 2.1 A/AA scan of all 13 pages (no serious/critical issues), no horizontal overflow at 390 px, MediaPipe assets requested only on the camera page | ✅ |

## Fixes after first real-user report ("no results")

- **Results off-screen:** result cards now scroll themselves into view (on phones they appeared below the fold).
- **Safari/iOS silent engine:** the AudioContext is now created and resumed inside the tap, before awaiting microphone permission; if still suspended, the next tap resumes it and the UI says so.
- **Real voices ignored:** silence gate lowered from −40 to −50 dBFS and clarity threshold from 0.90 to 0.85 — laptop mics with auto-gain off often deliver a sung voice at −45 dBFS. New unit tests (quiet and breathy voices detected, quiet noise still rejected) and `scripts/e2e-realworld.cjs` (quiet G3 voice heard and measured on a 390 px screen, result visible without scrolling).
- **Live hint while recording:** “Hearing you · G3” / “We can't hear you yet” / “No clear note”, so it's always clear whether the microphone works.
- **Camera:** per-frame failures on the GPU path now fall back to CPU, then show a clear message instead of silently producing nothing.

## Second user report ("mic and camera do nothing") — 2026-12-20

- The **live deployment** was tested in Chromium through the proxy: microphone pipeline, exercises and the five-vowel camera exercise all work. The fault is device/browser-specific, so a **Device check** page (/check) now runs each link (support, permission, engine state, audio arriving, loudness, pitch, camera picture, model load, face detection) and produces a copyable report.
- Firefox: streams whose sample rate differs from the AudioContext's no longer crash; the context is rebuilt at the track's rate.
- New guide (/guide), dashboard banner and help navigation.
- Accounts: `scripts/e2e-account.cjs` signs a pre-confirmed test user in, verifies sync (including an automatic push after a local change) in the database and the analytics view, then deletes the account through the UI and verifies nothing remains.

## Fixes made during QA

- **Contrast:** `paper-mute` and `paper-faint` tokens raised to ≥4.5:1 on every surface; chart/canvas label alpha raised.
- **Routine checkboxes:** accessible names now include the visible number (WCAG 2.5.3).
- **Settings:** display-name and A4 inputs gained accessible labels.
- **Assessment on mobile:** the step rail no longer causes 1,234 px horizontal overflow.
- Earlier in development the suites caught: settle time measured from window start instead of voice onset; praise for fast settling when most notes never settled; randomness during render rejected by Cache Components; `GET /api/coach` being prerendered at build time.

## How the test media are made

- Voice: `python3 scripts/make-test-voice.py` (A3, 5.5 Hz ±15¢ vibrato, 1/h harmonics).
- Noisy voice: the same signal from 3 s onward plus Gaussian noise (σ = 0.05), 3 s of noise first so the room check measures noise alone.
- Face video: any frontal portrait → `ffmpeg -loop 1 -i face.jpg -t 2 -r 30 -vf "scale=-2:480,pad=640:480:(ow-iw)/2:0" -pix_fmt yuv420p face.y4m`; dark variant adds `eq=brightness=-0.32:contrast=0.6`. Face media are not committed.

## Not yet covered (needs real people and devices)

- Real voices across voice types, ages and styles; a labelled corpus to tune the thresholds in `confidence.ts`, `interpret.ts`, `profile.ts` and `compare.ts`.
- Real microphones (laptop, USB, Bluetooth headsets — band-limited, affects tone metrics) and real rooms/reverb.
- Safari/iOS and Firefox on real hardware (AudioContext unlock, MediaPipe GPU delegate, camera + mic together); Android Chrome.
- Real faces with varied skin tones, glasses, beards and lighting for the camera metrics and especially the experimental tongue classifier.
- A live AI-coach response (requires a valid `ANTHROPIC_API_KEY`; logic is unit tested with an injected client).

## Pattern player (`scripts/e2e-patterns.cjs`)

`python3 scripts/make-test-pattern.py` writes `test-results/pattern-g3.wav` (the five-note scale from G3, 0.6 s per note, looped). The test opens `/studio/patterns?p=five-note-scale`, checks the default start note (G3), lets the reference play, sings it back through the fake mic and asserts ≥7/9 notes hit, then saves. Last run: 9/9, 0¢ mean error. The assessment suite also runs the new agility step (a held A3 hits 1/9 of the run, as expected).

## Real-singer validation (`npm run validate`)

Needs the vocadito dataset (CC BY 4.0, https://zenodo.org/records/5578807) unzipped and `VOCADITO_DIR` pointing at it. Results and limitations: `docs/validation/vocadito.md`. Run 2026-12-20: pitch shown correctly 94% of the time (median error 2.6¢); song intonation score r = 0.89 against hand-corrected pitch. Two changes were made from this data: the silence gate went from −50 to −60 dBFS (and now adapts to the measured room), raising detection of a quiet −40 dBFS-peak voice from 7% to 64%; the minimum note length for pattern scoring went from 120 to 80 ms (note F-measure 66% → 73.5%; two human experts agree on 78%).

## Tone and vibrato validation (VocalSet + Praat)

`VOCALSET_DIR=<VocalSet FULL> VOCALSET_OUT=/tmp/app.json npm run validate -- vocalset`, then `python3 -I validation/vocalset_praat.py <VocalSet FULL> /tmp/app.json docs/validation`. Run 2026-12-20 on 619 recordings / 2,425 notes by 20 professional singers: harmonicity r = 0.98 and H1–H2 r = 0.96 against Praat; breathy vs straight raised H1–H2 in 87% of singer–vowel pairs, belting raised brightness in 100%; vibrato agreed with a Praat reference on 93% of 106 long notes (sensitivity 73%, specificity 99%). This run also found and fixed a bug: wide operatic vibrato chopped held notes apart (half the vibrato arpeggios gave no notes). Notes now split only when both the frame pitch and its 150 ms average move; on vocadito this also improved the song intonation score (r 0.89 → 0.92) and note F-measure (73.5% → 73.9%).

## Camera validation (Lombard GRID video)

`node validation/camera/run.cjs <front videos> app.json` (SHARD=i/n for parallel runs), optionally again with scale 0.5, `python3 -I validation/camera/dlib_ref.py` for the dlib cross-check, then `python3 -I validation/camera/analyse.py`. Run 2026-12-20 on 1,080 videos of 54 talkers (3,230 vowel tokens): face tracked in 100% of frames; mouth wider on /i/ than /u/ for 81% of talkers, jaw drop larger on open vowels for 89%, mouth opening larger in noise for 89% (+14%); half-size frames r = 0.999. The MediaPipe rounding score did not separate /u/ from /i/ (61%, n.s.), so the OO feedback now also accepts a narrower mouth. A harness-only leak (fresh ImageBitmap per frame stops detection after ~4,800 frames) was found and avoided; `validation/camera/stream-test.cjs` confirmed the app's live <video> path tracks 15,000 consecutive frames without loss.

## Tester feedback form (`scripts/e2e-feedback.cjs`)

Runs the Device check, uses **Send with feedback** to carry its report to `/feedback`, fills the form and submits it to Supabase (`public.tester_feedback`, insert-only through the API). It writes a real row with `answers.other` = "E2E TEST — delete me"; remove it afterwards in the SQL editor: `delete from public.tester_feedback where answers->>'other' like 'E2E TEST%';`. Read submissions with `select * from analytics.tester_feedback;`.

