/**
 * E2E for the tester feedback form: Device check → "Send with feedback" carries
 * the report over; the form submits to Supabase (needs NEXT_PUBLIC_SUPABASE_* in
 * the build). The submitted row is tagged "E2E TEST" in `other` so it can be
 * deleted afterwards.
 *   BASE_URL=http://localhost:3000 node scripts/e2e-feedback.cjs
 */
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "http://localhost:3000";
const fail = (m) => { console.error("ASSERT FAIL:", m); process.exitCode = 1; };
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;

(async () => {
  const browser = await chromium.launch({ proxy, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["microphone", "camera"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/");
  await page.evaluate(() => {
    localStorage.setItem("vocaliq:v1:profile", JSON.stringify({ schemaVersion: 1, displayName: "Test", experience: "beginner", styles: ["pop"], goals: ["pitch-accuracy"], dailyMinutes: 15, cameraAnalysis: false, a4: 440, saMidi: null, notation: "western", guideDismissed: true, createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" }));
    localStorage.setItem("vocaliq:v1:results", JSON.stringify([{ id: "r1", exercise: "range", createdAt: "2026-12-20T10:00:00Z", a4: 440, conditions: { micLabel: "Fake", sampleRate: 48000, noiseFloorDbfs: -60, noiseClass: "quiet", clippingRatio: 0 }, confidence: { level: "medium", reasons: [] }, metrics: { lowMidi: 45, highMidi: 67, spanSemitones: 22 }, feedback: { verdict: "right", at: "2026-12-20T10:01:00Z" } }]));
  });
  // Device check hands its report to the form.
  await page.goto(BASE + "/check");
  await page.getByRole("button", { name: "Test microphone" }).click();
  // Wait for the microphone test to finish (its button is disabled while it runs).
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Test microphone") && !b.disabled) && document.body.innerText.includes("Results"), null, { timeout: 30000 });
  await page.getByRole("button", { name: "Send with feedback" }).click();
  await page.waitForURL(/\/feedback/);
  await page.waitForFunction(() => document.querySelector('textarea[placeholder="Paste the report here"]')?.value.length > 0, null, { timeout: 5000 }).catch(() => {});
  const report = await page.getByPlaceholder("Paste the report here").inputValue();
  if (!/mic/i.test(report)) fail("device report not carried over: " + report.slice(0, 80));
  await page.getByLabel("Device, browser and microphone").fill("E2E fake device");
  await page.getByRole("radio", { name: "No", exact: true }).first().click();
  await page.getByRole("radio", { name: "Trained" }).click();
  await page.getByLabel("Anything else?").fill("E2E TEST — delete me");
  const incl = await page.getByText("Include my “Did this match what you sang?” answers").innerText();
  if (!/\(1:/.test(incl)) fail("match answers not offered: " + incl);
  await page.getByRole("button", { name: "Send feedback" }).click();
  await page.waitForSelector("text=Thank you", { timeout: 15000 });
  console.log("sent:", (await page.getByText(/reference/).innerText()).trim());
  await page.screenshot({ path: "test-results/shots/70-feedback-sent.png", fullPage: true });
  if (errors.length) fail("page errors: " + errors.join(" / "));
  await browser.close();
  console.log(process.exitCode ? "FAILED" : "OK feedback");
})();
