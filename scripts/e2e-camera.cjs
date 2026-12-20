/**
 * E2E for the camera analysis. Verifies the self-hosted MediaPipe models load
 * in Chromium, and — when FAKE_VIDEO points to a .y4m containing a face —
 * that the face is tracked and the five-vowel exercise produces a summary.
 *   BASE_URL=http://localhost:3000 FAKE_VIDEO=/path/face.y4m node scripts/e2e-camera.cjs
 * (No face video in the repo: any frontal portrait converted with
 *  ffmpeg -loop 1 -i face.jpg -t 2 -r 30 -vf "scale=-2:480,pad=640:480:(ow-iw)/2:0" -pix_fmt yuv420p face.y4m)
 */
const { chromium } = require("playwright");
const fs = require("fs");
const BASE = process.env.BASE_URL || "http://localhost:3000";
const VIDEO = process.env.FAKE_VIDEO;
const OUT = process.env.SHOTS || "test-results/shots";
fs.mkdirSync(OUT, { recursive: true });
const fail = (m) => { console.error("ASSERT FAIL:", m); process.exitCode = 1; };

(async () => {
  const args = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"];
  if (VIDEO) args.push(`--use-file-for-fake-video-capture=${VIDEO}`);
  const browser = await chromium.launch({ args });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["camera"] })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const external = [];
  const appHost = new URL(BASE).hostname;
  page.on("request", (r) => { const u = new URL(r.url()); if (u.hostname !== appHost) external.push(u.hostname); });

  await page.goto(BASE + "/studio/visual");
  await page.getByRole("button", { name: "Start camera" }).click();
  await page.waitForSelector("text=/tracked live/", { timeout: 60000 });
  console.log("models loaded:", await page.locator("text=/tracked live/").innerText());
  if (external.length) fail("contacted external hosts: " + [...new Set(external)].join(","));

  if (!VIDEO) {
    await page.waitForSelector("text=No face", { timeout: 10000 });
    console.log("no-face video correctly reported; start disabled:", await page.getByRole("button", { name: "Start exercise" }).isDisabled());
  } else {
    await page.waitForSelector("text=Face tracked", { timeout: 20000 });
    await page.getByRole("button", { name: "Start exercise" }).click();
    await page.waitForSelector("text=Visible technique", { timeout: 60000 });
    const rows = await page.locator("table tbody tr").allInnerTexts();
    console.log("vowel rows:\n  " + rows.map((r) => r.replace(/\s+/g, " ")).join("\n  "));
    if (rows.length !== 5) fail("expected 5 vowel rows");
    const obs = await page.locator("ul li").allInnerTexts();
    console.log("observations:\n  " + obs.slice(0, 8).join("\n  "));
    // A still photo has identical shapes for every vowel: that must be flagged, not praised.
    if (!obs.some((o) => /similar mouth opening|changed very little/.test(o))) fail("static face should be flagged as undifferentiated vowels");
    const camOff = await page.locator("text=Camera on").count();
    if (camOff) fail("camera should turn off after the exercise");
    await page.screenshot({ path: OUT + "/45-visual-results.png", fullPage: true });
  }
  console.log("ERRORS:", JSON.stringify(errors));
  if (errors.length) process.exitCode = 1;
  await browser.close();
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
