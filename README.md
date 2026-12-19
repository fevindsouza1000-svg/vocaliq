# VocalIQ

**Listen to your voice. Understand your technique. Build a better voice through personalised practice.**

VocalIQ is an AI-assisted vocal coaching app for singers of every level and style — pop, Western classical, Hindustani, gospel, playback and more. It measures your singing in the browser, builds a vocal profile with honest confidence levels, and (in upcoming phases) generates a daily routine from what it actually hears.

## Current status

| Area | Status |
|---|---|
| Onboarding & local singer profile | ✅ Available |
| Microphone check, live level, clipping warning, room noise floor | ✅ Available |
| Camera preview with framing guide | ✅ Available (no automated analysis yet) |
| Live pitch: F0, note, cents, scrolling pitch curve, Western/sargam notation | ✅ Available |
| Reference notes (keyboard) and Sa drone with user-selected tonic | ✅ Available |
| Global mic/camera indicator, stop-all, auto-stop on tab hide | ✅ Available |
| Settings: profile edit, A4 reference, permissions status, export & delete data | ✅ Available |
| Scored exercises, vibrato, range, tone features | 🔜 Phase 2 |
| Mouth/jaw/posture analysis (MediaPipe) | 🔜 Phase 3 |
| Guided assessment, vocal profile, AI coach | 🔜 Phase 4 |
| Personalised routines, progress tracking, optional cloud sync | 🔜 Phase 5 |

Features that aren't built are labelled in the app. Nothing is simulated.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the technical proposal, feasibility analysis, limitations and roadmap.

## Requirements

- Node.js 20.9+ (tested on 22)
- A current Chromium, Firefox or Safari browser. Microphone/camera APIs require **https or localhost**.

## Install & run

```bash
npm install
npm run dev
```

Open http://localhost:3000. For accurate measurements use headphones (so reference tones and the drone aren't picked up) and a wired or USB microphone.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Unit tests (Vitest) for pitch detection, note maths, levels |
| `npm run lint` | ESLint |

## Privacy

- No account needed. Your profile and checks are stored in this browser only (`localStorage`).
- The microphone and camera turn on only when you press Start, show a red indicator while active, and stop when you leave the page or switch tabs.
- Audio and video are analysed on your device. Nothing is recorded or uploaded.
- Settings → *Delete all local data* erases everything VocalIQ stored.

## Deploy

VocalIQ is a standard Next.js app and currently needs no server secrets.

**Vercel:** import the repository, keep the defaults (`next build`), deploy. HTTPS is automatic, which the microphone requires.

**Self-hosted:**

```bash
npm ci && npm run build && npm start
```

Serve behind HTTPS (e.g. a reverse proxy with TLS).

When later phases add the AI coach and cloud sync, configure these server-side environment variables (never `NEXT_PUBLIC_`):

```
LLM_API_KEY=...                 # AI coaching (Phase 4)
SUPABASE_URL=...                # optional sync (Phase 5)
SUPABASE_ANON_KEY=...
```

## Safety

VocalIQ is a practice tool, not a medical device. Acoustic measurements are indicators, not diagnoses. Stop if singing hurts, and see an ENT or voice clinician if hoarseness, pain or loss of range persists for more than two weeks.

## End-to-end smoke test

Feeds a synthetic 220 Hz voice into Chromium's fake microphone and drives onboarding, equipment checks, live pitch, drone, navigation (capture must stop) and data deletion. Requires Playwright.

```bash
python3 scripts/make-test-voice.py
```

```bash
npm run build && npm start
```

```bash
node scripts/e2e-smoke.cjs
```

Screenshots are written to `test-results/shots/`.
