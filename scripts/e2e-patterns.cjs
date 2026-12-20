/**
 * E2E for the pattern player. Feeds test-results/pattern-g3.wav (a sung five-note scale from G3)
 * as the microphone and checks that the note-by-note scoring finds the notes.
 *   python3 scripts/make-test-pattern.py && npm run build && npm start
 *   BASE_URL=http://localhost:3000 node scripts/e2e-patterns.cjs
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const OUT = process.env.SHOTS || "test-results/shots";
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE_URL || "http://localhost:3000";
const WAV = path.resolve("test-results/pattern-g3.wav");
const fail = (m) => { console.error("ASSERT FAIL:", m); process.exitCode = 1; };
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;

(async () => {
  const browser = await chromium.launch({ proxy, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", `--use-file-for-fake-audio-capture=${WAV}`] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1, permissions: ["microphone"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(BASE + "/");
  await page.evaluate(() => {
    localStorage.setItem("vocaliq:v1:profile", JSON.stringify({ schemaVersion: 1, displayName: "Test", experience: "intermediate", styles: ["pop"], goals: ["pitch-accuracy"], dailyMinutes: 20, cameraAnalysis: false, a4: 440, saMidi: null, notation: "western", guideDismissed: true, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" }));
  });
  await page.goto(BASE + "/studio/patterns?p=five-note-scale");
  await page.click('button:has-text("Start microphone")');
  await page.waitForSelector('button:has-text("Hear it & sing")');
  const start = await page.getByLabel("Raise starting note").locator("..").innerText();
  if (!/G3/.test(start)) fail("default starting note should be G3: " + start);
  await page.click('button:has-text("Hear it & sing")');
  await page.getByRole("button", { name: "Stop", exact: true }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(7500);
  const live = await page.getByRole("status").allInnerTexts();
  console.log("live:", live.join(" / "));
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page.screenshot({ path: OUT + "/59-pattern-live.png" });
  await page.waitForSelector("text=Your result", { timeout: 10000 });
  const res = await page.locator("text=Your result").locator("xpath=ancestor::section[1]").innerText();
  console.log("PATTERN:", res.split("\n").filter(Boolean).slice(0, 16).join(" | "));
  const hit = res.match(/(\d+)\/9/);
  if (!hit || parseInt(hit[1]) < 7) fail("expected ≥7/9 notes hit: " + (hit && hit[0]));
  await page.screenshot({ path: OUT + "/60-pattern-result.png", fullPage: true });
  await page.click('button:has-text("Save result")');
  await page.waitForSelector("text=Saved to your history");
  // Real-world validation: the singer's verdict is stored with the saved result.
  await page.getByRole("button", { name: "No, something was off" }).or(page.getByText("Not quite")).first().click();
  await page.getByRole("button", { name: "Missed notes I sang" }).click();
  await page.waitForSelector("text=You said: Missed notes I sang");
  const fb = await page.evaluate(() => JSON.parse(localStorage.getItem("vocaliq:v1:results")).slice(-1)[0].feedback);
  if (!fb || fb.verdict !== "off" || fb.reason !== "missed-notes") fail("feedback not stored: " + JSON.stringify(fb));
  if (errors.length) fail("console errors: " + errors.join(" / "));
  await browser.close();
  console.log(process.exitCode ? "FAILED" : "OK patterns");
})();
