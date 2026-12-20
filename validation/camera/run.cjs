/**
 * Runs validation/camera/harness.ts in headless Chromium on every video in a
 * folder (frames decoded with ffmpeg) and writes per-frame app metrics.
 *   node validation/camera/run.cjs <videoDir> <out.json> [scale=1] [limit]
 */
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const [videoDir, outFile, scaleArg = "1", limitArg] = process.argv.slice(2);
const scale = Number(scaleArg);
const ROOT = path.resolve(__dirname, "../..");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "camval-"));

execFileSync("npx", ["--yes", "esbuild@0.25.0", path.join(__dirname, "harness.ts"), "--bundle", "--format=esm", `--outfile=${work}/harness.js`, `--alias:@=${ROOT}/src`, "--log-level=warning"], { stdio: "inherit", cwd: ROOT });
fs.writeFileSync(`${work}/index.html`, '<!doctype html><script type="module" src="/harness.js"></script>');

const types = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".html": "text/html", ".png": "image/png", ".task": "application/octet-stream" };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  const file = u.startsWith("/mediapipe/") ? path.join(ROOT, "public", u) : u.startsWith("/frames/") ? path.join(work, u) : path.join(work, u === "/" ? "index.html" : u);
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    res.end(d);
  });
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.error("console", m.type(), m.text().slice(0, 200)); });
  await page.goto(base + "/");
  await page.waitForFunction(() => typeof window.analyseFrames === "function");
  let videos = fs.readdirSync(videoDir).filter((f) => /\.(mov|mp4|webm|avi)$/.test(f)).sort();
  if (limitArg) videos = videos.slice(0, Number(limitArg));
  // SHARD=i/n processes every n-th video (parallel runs).
  if (process.env.SHARD) { const [i, n] = process.env.SHARD.split("/").map(Number); videos = videos.filter((_, k) => k % n === i); }
  // Resume: keep videos already in the output file.
  const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : {};
  let t0 = 0;
  for (const [k, v] of videos.entries()) {
    const id = v.replace(/\.[^.]+$/, "");
    if (out[id]) continue;
    const fdir = path.join(work, "frames", id);
    fs.mkdirSync(fdir, { recursive: true });
    const vf = scale === 1 ? [] : ["-vf", `scale=trunc(iw*${scale}/2)*2:trunc(ih*${scale}/2)*2`];
    execFileSync("ffmpeg", ["-v", "error", "-i", path.join(videoDir, v), ...vf, path.join(fdir, "%04d.png")]);
    const fps = Number(eval(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", path.join(videoDir, v)]).toString().trim()));
    const urls = fs.readdirSync(fdir).sort().map((f) => `/frames/${id}/${f}`);
    // Fresh timestamp range per video; the tracker treats each as a new clip after a gap.
    let frames = null;
    for (let attempt = 0; attempt < 2 && !frames; attempt++) {
      try {
        frames = await page.evaluate(([u, f, t]) => window.analyseFrames(u, f, t), [urls, fps, t0]);
      } catch (e) {
        console.error(`retry ${id}: ${e.message.split("\n")[0]}`);
        t0 += 60000;
      }
    }
    if (!frames) { fs.rmSync(fdir, { recursive: true }); continue; }
    t0 += (urls.length / fps) * 1000 + Number(process.env.GAP_MS ?? 5000);
    out[id] = { fps, frames };
    fs.rmSync(fdir, { recursive: true });
    if (k % 25 === 0) { console.log(`${k + 1}/${videos.length}`); fs.writeFileSync(outFile, JSON.stringify(out)); }
  }
  fs.writeFileSync(outFile, JSON.stringify(out));
  await browser.close();
  server.close();
  fs.rmSync(work, { recursive: true });
  console.log("wrote", Object.keys(out).length, "videos →", outFile);
})();
