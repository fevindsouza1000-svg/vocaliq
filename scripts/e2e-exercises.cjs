/**
 * E2E for Phase 2 exercises. Feeds test-results/voice220.wav (A3, 5.5 Hz ±15¢ vibrato)
 * as the microphone through the real AudioWorklet pipeline and checks each
 * exercise's measured output.
 *   python3 scripts/make-test-voice.py && npm run build && npm start
 *   BASE_URL=http://localhost:3000 node scripts/e2e-exercises.cjs
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const OUT = process.env.SHOTS || "test-results/shots";
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE_URL || "http://localhost:3000";
const WAV = path.resolve(process.env.VOICE_WAV || "test-results/voice220.wav");
const fail = (m) => { console.error("ASSERT FAIL:", m); process.exitCode = 1; };

(async () => {
  const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", `--use-file-for-fake-audio-capture=${WAV}`] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, permissions: ["microphone"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto(BASE + "/");
  await page.evaluate(() => {
    localStorage.setItem("vocaliq:v1:profile", JSON.stringify({ schemaVersion: 1, displayName: "Test", experience: "intermediate", styles: ["pop"], goals: ["pitch-accuracy"], dailyMinutes: 20, cameraAnalysis: false, a4: 440, saMidi: null, notation: "western", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" }));
    localStorage.setItem("vocaliq:v1:equipment", JSON.stringify({ micLabel: "Fake", noiseFloorDbfs: -68, noiseClass: "quiet", sampleRate: 48000, cameraOk: null, cameraResolution: null, checkedAt: "2026-12-01T00:00:00Z" }));
  });

  // Sustained note
  await page.goto(BASE + "/studio/sustain");
  await page.click('button:has-text("Start microphone")');
  await page.waitForSelector('button:has-text("Record")');
  await page.waitForTimeout(500);
  await page.click('button:has-text("Use the note I")');
  const tgt = await page.locator("text=Target:").first().locator("..").innerText();
  console.log("Sustain target:", tgt.replace(/\s+/g, " "));
  await page.click('button:has-text("Hear note & record")');
  await page.waitForSelector("text=Recording", { timeout: 5000 });
  await page.waitForTimeout(5500);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page.waitForSelector("text=Your result");
  const sustainTiles = await page.locator("text=Your result").locator("xpath=ancestor::section[1]").innerText();
  console.log("SUSTAIN:", sustainTiles.split("\n").slice(0, 30).join(" | "));
  const vib = sustainTiles.match(/Vibrato\s*\n\s*([\d.]+)/i);
  if (!vib || Math.abs(parseFloat(vib[1]) - 5.5) > 0.4) fail("vibrato rate not ~5.5 Hz: " + (vib && vib[1]));
  const toneTxt = await page.locator("#tone-h").locator("xpath=ancestor::section[1]").innerText();
  console.log("TONE:", toneTxt.split("\n").filter(Boolean).slice(0, 14).join(" | "));
  const hnr = toneTxt.match(/Harmonicity\s*\n\s*(-?\d+)/i);
  if (!hnr || parseInt(hnr[1]) < 15) fail("clean synthetic voice should show high harmonicity: " + (hnr && hnr[1]));
  const h12 = toneTxt.match(/H1–H2\s*\n\s*(-?[\d.]+)/i);
  if (!h12 || Math.abs(parseFloat(h12[1]) - 6.0) > 1.5) fail("H1–H2 should be ≈6 dB for 1/h harmonics: " + (h12 && h12[1]));
  await page.screenshot({ path: OUT + "/30-sustain-result.png", fullPage: true });
  await page.click('button:has-text("Save result")');
  await page.waitForSelector("text=Saved to your history");

  // Range
  await page.goto(BASE + "/studio/range");
  await page.click('button:has-text("Start microphone")');
  await page.click('button:has-text("Record glide")');
  await page.waitForTimeout(3500);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page.waitForSelector("text=Observed range");
  const rangeTxt = await page.locator("text=Observed range").first().locator("xpath=ancestor::section[1]").innerText();
  console.log("RANGE:", rangeTxt.split("\n").slice(0, 10).join(" | "));
  if (!/A3/.test(rangeTxt)) fail("range should be around A3");
  await page.click('button:has-text("Save result")');
  await page.screenshot({ path: OUT + "/31-range-result.png", fullPage: true });

  // Pitch match (calibrates to A3; targets A3 B3 C#4 D4 G3; the fake voice stays on A3)
  await page.goto(BASE + "/studio/match");
  await page.click('button:has-text("Start microphone")');
  await page.click('button:has-text("Start")');
  await page.waitForSelector("text=Note 1 of 5", { timeout: 8000 });
  await page.screenshot({ path: OUT + "/32-match-running.png" });
  await page.waitForSelector("text=Your result", { timeout: 40000 });
  const matchTxt = await page.locator("text=Your result").locator("xpath=ancestor::section[1]").innerText();
  console.log("MATCH:", matchTxt.split("\n").slice(0, 16).join(" | "));
  const chips = await page.locator("span.font-mono:has-text('¢')").allInnerTexts();
  console.log("TRIAL CHIPS:", chips.join(" , "));
  if (!chips[0] || !/^A3\s*[+-]?\d{1,2}¢/.test(chips[0].replace(/\n/g, ""))) fail("first trial (A3) should be within ±99¢: " + chips[0]);
  await page.click('button:has-text("Save result")');
  await page.screenshot({ path: OUT + "/33-match-result.png", fullPage: true });

  // Progress + My Voice show saved data
  await page.goto(BASE + "/progress");
  await page.waitForSelector("text=History");
  const hist = await page.locator("text=History").locator("xpath=ancestor::section[1]").locator("li").count();
  console.log("History items:", hist);
  if (hist !== 3) fail("expected 3 history items");
  await page.screenshot({ path: OUT + "/34-progress.png", fullPage: true });
  await page.goto(BASE + "/voice");
  await page.waitForSelector("text=Measured so far");
  await page.screenshot({ path: OUT + "/35-voice.png", fullPage: true });

  // Mobile exercise
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, permissions: ["microphone"] });
  const mp = await m.newPage();
  await mp.goto(BASE + "/studio/sustain");
  await mp.screenshot({ path: OUT + "/36-m-sustain.png", fullPage: true });

  console.log("ERRORS:", JSON.stringify(errors));
  if (errors.length) process.exitCode = 1;
  await browser.close();
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
