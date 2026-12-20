/**
 * QA sweep: axe accessibility scan (WCAG 2.1 A/AA) of every page, horizontal
 * overflow on a 390px phone, and lazy-loading of the camera library.
 *   BASE_URL=http://localhost:3000 STATE=state.json node scripts/e2e-qa.cjs
 * STATE (optional) is a localStorage snapshot so data-filled pages are scanned.
 */
const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const fs = require("fs");
const BASE = process.env.BASE_URL || "http://localhost:3000";
const PAGES = ["/", "/onboarding", "/assessment", "/assessment/run", "/voice", "/studio", "/studio/match", "/studio/sustain", "/studio/range", "/studio/visual", "/routine", "/progress", "/settings", "/guide", "/check", "/account", "/privacy", "/feedback", "/science", "/studio/patterns"];
const fail = (m) => { console.error("ASSERT FAIL:", m); process.exitCode = 1; };

(async () => {
  const browser = await chromium.launch();
  const state = process.env.STATE ? JSON.parse(fs.readFileSync(process.env.STATE, "utf8")) : null;
  for (const [label, viewport] of [["desktop", { width: 1440, height: 1000 }], ["mobile", { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    await page.goto(BASE + "/");
    if (state) await page.evaluate((o) => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); }, state);
    for (const path of PAGES) {
      const requests = [];
      const onReq = (r) => requests.push(r.url());
      page.on("request", onReq);
      await page.goto(BASE + path);
      await page.waitForTimeout(600);
      page.off("request", onReq);
      if (label === "desktop") {
        const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        for (const v of bad) console.log(`  [a11y ${v.impact}] ${path} ${v.id}: ${v.nodes.length} node(s) — ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
        if (bad.length) fail(`${path}: ${bad.length} serious/critical accessibility issue(s)`);
        if (path !== "/studio/visual" && requests.some((u) => u.includes("/mediapipe/"))) fail(`${path} loaded MediaPipe assets`);
      } else {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (overflow > 1) fail(`${path}: ${overflow}px horizontal overflow on mobile`);
      }
    }
    await ctx.close();
  }
  console.log("QA sweep finished");
  await browser.close();
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
