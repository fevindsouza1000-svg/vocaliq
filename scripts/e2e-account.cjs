/**
 * E2E for accounts (needs a reachable Supabase project and a confirmed test user):
 *   BASE_URL=... TEST_EMAIL=... TEST_PASSWORD=... node scripts/e2e-account.cjs
 * Signs in, checks that local data syncs, then deletes the account via the UI.
 */
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "http://localhost:3000";
const fail = (m) => { console.error("ASSERT FAIL:", m); process.exitCode = 1; };
const btn = (p, name) => p.getByRole("button", { name, exact: true });
(async () => {
  const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } } : {});
  const page = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/");
  await page.evaluate(() => {
    localStorage.setItem("vocaliq:v1:profile", JSON.stringify({ schemaVersion: 1, displayName: "E2E", experience: "beginner", styles: ["pop"], goals: ["range"], dailyMinutes: 15, cameraAnalysis: false, a4: 440, saMidi: null, notation: "western", createdAt: "2026-12-20T00:00:00Z", updatedAt: "2026-12-20T00:00:00Z" }));
    localStorage.setItem("vocaliq:v1:practice", JSON.stringify([{ date: "2026-12-20", exerciseId: "warm-lip-trill", seconds: 180, completedAt: "2026-12-20T08:00:00Z" }]));
  });
  await page.goto(BASE + "/account");
  await page.getByLabel("Email").fill(process.env.TEST_EMAIL);
  await page.getByLabel("Password").fill(process.env.TEST_PASSWORD);
  await btn(page, "Sign in").last().click();
  await page.waitForSelector("text=Your account", { timeout: 20000 });
  await page.getByText("Synced", { exact: true }).waitFor({ timeout: 20000 }).catch(() => fail("did not reach Synced"));
  console.log("account card:", (await page.locator("section").filter({ hasText: "Last synced" }).innerText()).replace(/\s+/g, " ").slice(0, 220));
  await page.screenshot({ path: "test-results/shots/60-account.png", fullPage: true });
  // A new local change should push automatically.
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem("vocaliq:v1:practice"));
    p.push({ date: "2026-12-20", exerciseId: "cool-hum", seconds: 120, completedAt: "2026-12-20T08:10:00Z" });
    localStorage.setItem("vocaliq:v1:practice", JSON.stringify(p));
    window.dispatchEvent(new CustomEvent("vocaliq:storage"));
  });
  await page.waitForTimeout(5000);
  if (process.env.PAUSE_FILE) { require("fs").writeFileSync(process.env.PAUSE_FILE, "ready"); await new Promise((r) => setTimeout(r, 15000)); }
  await btn(page, "Delete my account and cloud data").click();
  await btn(page, "Yes, delete permanently").click();
  await page.waitForSelector("text=Create account", { timeout: 20000 }).catch(() => fail("not signed out after deletion"));
  console.log("deleted + signed out; local profile kept:", !!(await page.evaluate(() => localStorage.getItem("vocaliq:v1:profile"))));
  console.log("ERRORS:", JSON.stringify(errors));
  await b.close();
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
