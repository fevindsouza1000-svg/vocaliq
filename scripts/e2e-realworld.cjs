/**
 * Real-world regressions on a phone-sized screen: a quiet voice (~-45 dBFS,
 * auto-gain off) must be heard, the live hint must say so, and the result
 * must scroll into view after the exercise.
 *   BASE_URL=... QUIET_WAV=/path/voice-quiet.wav node scripts/e2e-realworld.cjs
 */
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "http://localhost:3000";
const fail = (m) => { console.error("ASSERT FAIL:", m); process.exitCode = 1; };
(async () => {
  const b = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${process.env.QUIET_WAV}`] });
  const page = await (await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone"] })).newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/studio/sustain");
  await page.getByRole("button", { name: "Start microphone", exact: true }).click();
  await page.getByRole("button", { name: "Record", exact: true }).click();
  await page.waitForSelector("text=/Hearing you/", { timeout: 8000 }).catch(() => fail("quiet voice was not heard"));
  console.log("hint:", await page.locator("[role=status]").filter({ hasText: /Hearing|hear/ }).first().innerText().catch(() => "none"));
  await page.waitForTimeout(4000);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await page.waitForSelector("text=Your result");
  await page.waitForTimeout(1200); // smooth scroll
  const box = await page.locator("text=Your result").boundingBox();
  console.log("result heading y on screen:", Math.round(box.y), "of 844");
  if (box.y < 0 || box.y > 844) fail("result card is off-screen after the exercise");
  const txt = (await page.locator("text=Your result").locator("xpath=ancestor::section[1]").innerText()).split("\n").filter(Boolean).slice(0, 10).join(" | ");
  console.log("result:", txt);
  if (!/G3/.test(txt)) fail("quiet G3 voice should be measured as G3");
  console.log("ERRORS:", JSON.stringify(errors));
  await b.close();
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
