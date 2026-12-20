# VocalIQ

**Listen to your voice. Understand your technique. Build a better voice through personalised practice.**

VocalIQ is an AI-assisted vocal coaching app for singers of every level and style — pop, Western classical, Hindustani, gospel, playback and more. It measures your singing in the browser, builds a vocal profile with honest confidence levels, and (in upcoming phases) generates a daily routine from what it actually hears.

**Live:** https://vocaliq-taupe.vercel.app (deployed on Vercel from `main`)

## Current status

| Area | Status |
|---|---|
| Onboarding & local singer profile | ✅ Available |
| Microphone check, live level, clipping warning, room noise floor | ✅ Available |
| Camera: framing check, and visible vowel shapes, jaw drop, head steadiness, visible tension and shoulder posture (MediaPipe, on-device) | ✅ Available |
| Visible-tongue observation | ✅ Experimental (only when the mouth is open and well lit) |
| Live pitch: F0, note, cents, scrolling pitch curve, Western/sargam notation | ✅ Available |
| Reference notes (keyboard) and Sa drone with user-selected tonic | ✅ Available |
| Global mic/camera indicator, stop-all, auto-stop on tab hide | ✅ Available |
| Settings: profile edit, A4 reference, permissions status, export & delete data | ✅ Available |
| Measured exercises: pitch matching, sustained note (stability, drift, vibrato), range glide — each with confidence levels and plain-language feedback | ✅ Available |
| In-memory take playback (audio never saved) and saved-results history | ✅ Available |
| Progress: practice days, trend charts with setup-change markers, history | ✅ Available |
| Tone indicators on held notes: harmonicity, H1–H2 (breathy/pressed), 2–4 kHz ring, brightness, loudness steadiness | ✅ Available |
| Guided assessment, vocal profile with confidence, optional AI coach | ✅ Available |
| Personalised daily routines with timers, completion and streaks | ✅ Available |
| Assessment comparison (with not-comparable rules) and weekly/monthly practice charts | ✅ Available |
| How-to guide, device check (pinpoints mic/camera problems) | ✅ Available |
| Optional account (Supabase) with consented cloud backup and private analytics views | ✅ Available |
| Scales/runs/sargam pattern player + agility measurement | ✅ Available |
| Validation on real voices and faces (vocadito, VocalSet + Praat, Lombard GRID video; see docs/validation) | ✅ Pitch, notes, intonation, tone, vibrato, mouth/jaw |
| "Did this match?" feedback on saved results | ✅ Available |
| Tester feedback form (/feedback; tester guide in a shared doc) | ✅ Available |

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

`npm run dev` and `npm run build` first run `scripts/fetch-mediapipe.mjs`, which copies the MediaPipe WebAssembly runtime into `public/mediapipe/` and downloads the face and pose models (about 23 MB, gitignored), so the camera analysis is fully self-hosted.

Open http://localhost:3000. For accurate measurements use headphones (so reference tones and the drone aren't picked up) and a wired or USB microphone.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Unit tests (Vitest): pitch detection, engine, exercise metrics, confidence, interpretation |
| `npm run lint` | ESLint |

## Privacy

- No account needed. Your profile, checks and saved exercise measurements are stored in this browser only (`localStorage`).
- Exercise recordings are kept in memory so you can play them back, and discarded when you leave the page. Only measurements are saved, and only when you press “Save result”.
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

### Optional: AI coach

The AI coach (My Voice → AI coach) calls Claude from a server route. Set the key as a **server-side** environment variable — never a `NEXT_PUBLIC_` one:

```
ANTHROPIC_API_KEY=...
```

Without it, the app works fully and the coach panel says it isn't configured. The coach receives only summarised measurements (previewable in the app), never audio, video or names, and only after the user ticks the consent box. Requests are size-limited, schema-validated and rate-limited per client.

## Accounts & analytics (optional)

Accounts use Supabase (project `vocaliq`). Set these public values in Vercel (already done for the live site):

```
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

They are safe in the browser: row-level security limits every user to their own row in `public.user_data`. Users must tick a consent box to create an account; they can delete their account and data from the Account page. Only measurements are stored — never audio or video.

**Supabase dashboard settings (required for public sign-ups):**
1. Authentication → URL Configuration → Site URL: `https://vocaliq-taupe.vercel.app`, and add `https://vocaliq-taupe.vercel.app/account` to Redirect URLs.
2. Supabase's built-in email only reaches your own team members. Either set up custom SMTP (Authentication → Emails → SMTP settings, e.g. Resend) **or** turn off “Confirm email” (Authentication → Sign In / Providers → Email). Password-reset emails also need custom SMTP.

**Analysing the data:** open the SQL editor in Supabase and query the private `analytics` schema (not exposed through the API):

```sql
select * from analytics.users;            -- one row per account: experience, styles, goals, activity counts, browser/OS
select * from analytics.assessments;      -- one row per assessment: key metrics, confidence, top focus area
select * from analytics.daily_activity;   -- active users and practice minutes per day
select experience, count(*), round(avg(pitch_error_cents)) as avg_pitch_error
from analytics.assessments where pitch_confidence in ('medium','high') group by 1;
```

## Safety

VocalIQ is a practice tool, not a medical device. Acoustic measurements are indicators, not diagnoses. Stop if singing hurts, and see an ENT or voice clinician if hoarseness, pain or loss of range persists for more than two weeks.

## Quality

See [`docs/QA.md`](docs/QA.md) for the latest QA report (unit, E2E, noise and lighting conditions, accessibility, mobile).

## End-to-end tests

Both scripts feed a synthetic voice (A3 with 5.5 Hz vibrato) into Chromium's fake microphone, so the real audio pipeline is exercised. They require Playwright and a running build.

```bash
python3 scripts/make-test-voice.py
```

```bash
npm run build && npm start
```

```bash
node scripts/e2e-smoke.cjs
```

```bash
node scripts/e2e-exercises.cjs
```

`e2e-camera` checks that the self-hosted MediaPipe models load without contacting external hosts and, given `FAKE_VIDEO` (a `.y4m` with a face), runs the five-vowel camera exercise. `e2e-assessment` runs the full guided assessment and checks the profile and routine. `e2e-smoke` covers onboarding, equipment checks, live pitch, drone, navigation (capture must stop) and data deletion. `e2e-exercises` runs all three measured exercises and checks the measured vibrato rate, range and pitch-matching offsets. Set `BASE_URL` if the server isn't on port 3000. Screenshots go to `test-results/shots/`.
