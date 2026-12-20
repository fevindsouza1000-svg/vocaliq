/**
 * E2E: full guided assessment with the synthetic A3 voice as the microphone,
 * then checks the generated vocal profile. Run against a production build:
 *   BASE_URL=http://localhost:3000 node scripts/e2e-assessment.cjs
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const OUT = process.env.SHOTS || "test-results/shots";
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE_URL || "http://localhost:3000";
const WAV = path.resolve(process.env.VOICE_WAV || "test-results/voice220.wav");
const fail = (m) => { console.error("ASSERT FAIL:", m); process.exitCode = 1; };
const btn = (page, name) => page.getByRole("button", { name, exact: true });

(async () => {
  const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", `--use-file-for-fake-audio-capture=${WAV}`] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ["microphone"] })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(BASE + "/");
  await page.evaluate(() => localStorage.setItem("vocaliq:v1:profile", JSON.stringify({ schemaVersion: 1, displayName: "Test", experience: "intermediate", styles: ["pop"], goals: ["pitch-accuracy", "breath-control"], dailyMinutes: 20, cameraAnalysis: false, a4: 440, saMidi: null, notation: "western", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" })));

  await page.goto(BASE + "/assessment/run");
  await btn(page, "Start microphone").click();
  await btn(page, "Begin").click();
  // Room: the fake mic is never silent, so this is correctly reported as noisy.
  await btn(page, "Measure room noise").click();
  await btn(page, "Continue").click({ timeout: 8000 });
  // Speaking
  await btn(page, "Record reading").click();
  await page.waitForTimeout(4000);
  await btn(page, "Stop").click();
  await btn(page, "Use this & continue").click();
  // Vowel
  await btn(page, "Record").click();
  await page.waitForTimeout(5000);
  await btn(page, "Stop").click();
  await btn(page, "Use this take & continue").click();
  // Pitch match
  await btn(page, "Start").click();
  await btn(page, "Use this take & continue").click({ timeout: 45000 });
  // Range
  await btn(page, "Record glide").click();
  await page.waitForTimeout(3500);
  await btn(page, "Stop").click();
  await btn(page, "Use this take & continue").click();
  // Held notes ×3 (auto-stop at 8 s)
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector(`text=Note ${i + 1} of 3`);
    await btn(page, "Hear note & record").click();
    await btn(page, "Use this take & continue").click({ timeout: 20000 });
  }
  // Agility: five-note run (a single held tone hits only the matching notes)
  await page.waitForSelector("text=Quick five-note run");
  await btn(page, "Hear it & sing").click();
  await page.waitForSelector("text=Your result", { timeout: 25000 });
  const agil = await page.locator("text=Notes hit").count();
  console.log("agility measured:", agil > 0);
  if (await page.getByRole("button", { name: "Use this take & continue", exact: true }).count()) await btn(page, "Use this take & continue").click();
  else await btn(page, "Skip step").click();
  await page.screenshot({ path: OUT + "/40-assessment-song.png", fullPage: true });
  // Song
  await btn(page, "Record song").click();
  await page.waitForTimeout(7000);
  await btn(page, "Stop").click();
  const songOk = await page.locator("text=Use this & continue").count();
  if (songOk) await btn(page, "Use this & continue").click();
  else { console.log("Song not measurable (expected for a single held tone) — skipping"); await btn(page, "Skip step").click(); }

  await page.waitForSelector("text=Assessment complete", { timeout: 10000 });
  await btn(page, "See your vocal profile").click();
  await page.waitForURL("**/voice");
  await page.waitForSelector("text=Focus areas");
  await page.screenshot({ path: OUT + "/41-profile.png", fullPage: true });
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("vocaliq:v1:assessments") || "[]"));
  const p = stored[0] && stored[0].profile;
  if (!p) fail("no profile stored");
  else {
    console.log("speaking:", p.speakingPitch.value && p.speakingPitch.value.midi.toFixed(1), "| observed:", JSON.stringify(p.observedRange.value), "| comfortable:", JSON.stringify(p.comfortableRange.value), p.comfortableRange.evidence);
    console.log("strengths:", p.strengths.map((s) => s.area).join(","), "| focus:", p.focusAreas.map((f) => `${f.area}:${f.priority.toFixed(2)}`).join(","));
    console.log("agility:", stored[0].agility ? stored[0].agility.metrics.hits + "/" + stored[0].agility.metrics.total : "none", "| noise:", stored[0].noiseClass, "| notes:", stored[0].notes.length, "| skipped:", stored[0].skipped.join(","));
    if (Math.round(p.speakingPitch.value.midi) !== 57) fail("speaking pitch should be A3 (57) for the synthetic voice");
    if (p.comfortableRange.value !== null) fail("only A3 was sung accurately; no comfortable range should be claimed");
    if (p.pitchAccuracy.confidence !== "low") fail("noisy room should cap confidence at low, got " + p.pitchAccuracy.confidence);
    if (!p.focusAreas.length || p.focusAreas[0].area !== "pitch-accuracy") fail("pitch accuracy should be the top focus area");
  }
  // Routine generated from this profile
  await page.goto(BASE + "/routine");
  await page.waitForSelector("text=Today's vocal training");
  if (await page.locator("text=Provisional routine").count()) fail("routine should be based on the assessment");
  const firstFocus = await page.locator("ol[aria-label=\"Today's routine\"] > li").nth(1).innerText();
  console.log("Routine item 2:", firstFocus.replace(/\s+/g, " ").slice(0, 80));
  if (!/Pitch accuracy/i.test(firstFocus)) fail("first focus block should be pitch accuracy");
  await page.locator("ol[aria-label=\"Today's routine\"] > li").nth(1).locator("button[aria-expanded]").click();
  await page.waitForSelector("text=Why today:");
  await btn(page, "Start timer").click();
  await page.waitForTimeout(1300);
  const t = await page.locator("[role=timer]").innerText();
  console.log("Timer after 1.3s:", t);
  await page.locator("ol[aria-label=\"Today's routine\"] > li").nth(0).locator("button[aria-pressed]").click();
  await page.waitForSelector("text=1/");
  await page.screenshot({ path: OUT + "/42-routine.png", fullPage: true });
  await page.goto(BASE + "/");
  await page.waitForSelector("text=Today's training");
  await page.screenshot({ path: OUT + "/43-dashboard.png", fullPage: true });
  const practice = await page.evaluate(() => JSON.parse(localStorage.getItem("vocaliq:v1:practice") || "[]"));
  if (practice.length !== 1) fail("one practice entry expected, got " + practice.length);

  if (process.env.STATE_OUT) fs.writeFileSync(process.env.STATE_OUT, await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage)))));
  console.log("ERRORS:", JSON.stringify(errors));
  if (errors.length) process.exitCode = 1;
  await browser.close();
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
