/**
 * Long-session check of the live camera path with Chromium's fake webcam.
 *   node validation/camera/stream-test.cjs <video.y4m> [frames=15000]
 */
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const [y4m, total = "15000"] = process.argv.slice(2);
const ROOT = path.resolve(__dirname, "../..");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "camstream-"));
execFileSync("npx", ["--yes", "esbuild@0.25.0", path.join(__dirname, "harness.ts"), "--bundle", "--format=esm", `--outfile=${work}/harness.js`, `--alias:@=${ROOT}/src`, "--log-level=warning"], { stdio: "inherit", cwd: ROOT });
fs.writeFileSync(`${work}/index.html`, '<!doctype html><script type="module" src="/harness.js"></script>');
const types = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".html": "text/html" };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  const file = u.startsWith("/mediapipe/") ? path.join(ROOT, "public", u) : path.join(work, u === "/" ? "index.html" : u);
  fs.readFile(file, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" }); res.end(d); });
});
(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${path.resolve(y4m)}`] });
  const page = await (await browser.newContext({ permissions: ["camera"] })).newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => typeof window.streamTest === "function");
  const log = await page.evaluate((n) => window.streamTest(n), Number(total));
  console.log(JSON.stringify(log));
  await browser.close(); server.close(); fs.rmSync(work, { recursive: true });
})();
