/**
 * Hard conditions. Expects honest degradation, not invented results.
 *   NOISY_WAV: 3 s of noise, then voice + noise (see docs/QA.md for how it's made)
 *   DARK_VIDEO: a poorly lit face .y4m
 *   BASE_URL=http://localhost:3000 NOISY_WAV=... DARK_VIDEO=... node scripts/e2e-conditions.cjs
 */
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "http://localhost:3000";
const fail = (m) => { console.error("ASSERT FAIL:", m); process.exitCode = 1; };
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const profile = JSON.stringify({ schemaVersion: 1, displayName: "QA", experience: "intermediate", styles: ["pop"], goals: ["pitch-accuracy"], dailyMinutes: 20, cameraAnalysis: true, a4: 440, saMidi: null, notation: "western", createdAt: "x", updatedAt: "x" });

async function noisy(browser) {
  const ctx = await browser.newContext({ permissions: ["microphone"] });
  const page = await ctx.newPage();
  await page.goto(BASE + "/");
  await page.evaluate((p) => localStorage.setItem("vocaliq:v1:profile", p), profile);
  await page.goto(BASE + "/assessment");
  await btn(page, "Start microphone").click();
  await btn(page, "Measure room noise (3 s)").click();
  await page.waitForSelector("text=Last noise measurement", { timeout: 8000 });
  const room = (await page.locator("text=Last noise measurement").locator("..").innerText()).replace(/\s+/g, " ");
  console.log("noisy room:", room);
  if (!/Noisy|background noise/.test(room)) fail("background hiss should be classified as moderate or noisy");
  await page.goto(BASE + "/studio/sustain");
  await btn(page, "Start microphone").click();
  await btn(page, "Record").click();
  await page.waitForTimeout(9000);
  await btn(page, "Stop").click();
  await page.waitForSelector("text=Your result");
  const res = (await page.locator("text=Your result").locator("xpath=ancestor::section[1]").innerText()).split("\n").filter(Boolean).slice(0, 14).join(" | ");
  console.log("sustain in noise:", res);
  if (/High confidence/.test(res)) fail("a noisy room must not yield high confidence");
  if (!/A3/.test(res) && !/Not enough data/.test(res)) fail("pitch should still read A3, or report not enough data");
  await ctx.close();
}

async function dark(browser) {
  const ctx = await browser.newContext({ permissions: ["camera"] });
  const page = await ctx.newPage();
  await page.goto(BASE + "/studio/visual");
  await btn(page, "Start camera").click();
  await page.waitForSelector("text=/tracked live/", { timeout: 60000 });
  await page.waitForTimeout(2500);
  const tracked = (await page.locator("text=Face tracked").count()) > 0;
  console.log("dark face tracked:", tracked);
  if (!tracked) {
    if (!(await btn(page, "Start exercise").isDisabled())) fail("exercise must not start without a tracked face");
    console.log("→ honestly reports no face and blocks the exercise");
  } else {
    await btn(page, "Start exercise").click();
    await page.waitForSelector("text=Visible technique", { timeout: 60000 });
    const tongue = await page.locator("table tbody tr td:last-child").allInnerTexts();
    console.log("tongue readings in poor light:", tongue.join(", "));
    if (tongue.some((t) => /^Visible/.test(t))) fail("poor light must not produce a visible-tongue reading");
  }
  await ctx.close();
}

(async () => {
  if (process.env.NOISY_WAV) {
    const b = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-audio-capture=${process.env.NOISY_WAV}`] });
    await noisy(b);
    await b.close();
  }
  if (process.env.DARK_VIDEO) {
    const b = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${process.env.DARK_VIDEO}`] });
    await dark(b);
    await b.close();
  }
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
