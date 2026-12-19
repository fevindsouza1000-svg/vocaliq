const { chromium } = require('playwright');
const OUT = process.env.SHOTS || 'test-results/shots';
require('fs').mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE_URL || 'http://localhost:3000';
(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--use-file-for-fake-audio-capture=' + require('path').resolve(process.env.VOICE_WAV || 'test-results/voice220.wav') + ''] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1, permissions: ['microphone', 'camera'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));

  await page.goto(BASE + '/');
  await page.waitForSelector('text=Set up your studio');
  await page.screenshot({ path: OUT + '/01-welcome.png' });

  await page.click('text=Set up your studio');
  await page.waitForURL('**/onboarding');
  await page.fill('input[placeholder="Your name or a nickname"]', 'Asha');
  await page.screenshot({ path: OUT + '/02-onb-name.png' });
  await page.click('button:has-text("Continue")');
  await page.click('button:has-text("Intermediate")');
  await page.screenshot({ path: OUT + '/03-onb-exp.png' });
  await page.click('button:has-text("Continue")');
  await page.click('button:has-text("Hindustani classical")');
  await page.click('button:has-text("Playback / film")');
  await page.click('button:has-text("Continue")');
  await page.click('button:has-text("Sing more in tune")');
  await page.click('button:has-text("Structured riyaz")');
  await page.click('button:has-text("Continue")');
  await page.click('button[aria-pressed]:has-text("20")');
  await page.click('button:has-text("Continue")');
  await page.click('button:has-text("Yes, include camera exercises")');
  await page.screenshot({ path: OUT + '/04-onb-camera.png' });
  await page.click('button:has-text("Continue")');
  await page.waitForSelector('text=Your studio is ready, Asha.');
  await page.screenshot({ path: OUT + '/05-onb-review.png' });
  await page.click('text=Enter the studio');
  await page.waitForURL(BASE + '/');
  await page.waitForSelector('text=Your next steps');
  await page.screenshot({ path: OUT + '/06-dashboard.png', fullPage: true });

  // Assessment: mic + camera
  await page.goto(BASE + '/assessment');
  await page.click('button:has-text("Start microphone")');
  await page.waitForSelector('text=Microphone is on', { timeout: 10000 });
  await page.waitForTimeout(800);
  await page.click('button:has-text("Measure room noise")');
  await page.waitForSelector('text=Last noise measurement', { timeout: 8000 });
  await page.click('button:has-text("Start camera")');
  await page.waitForSelector('text=Microphone and camera are on', { timeout: 10000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + '/07-assessment.png', fullPage: true });
  const noise = await page.locator('text=Last noise measurement').locator('..').innerText();
  console.log('NOISE:', noise.replace(/\n/g, ' '));
  await page.click('button:has-text("Framing looks good")');
  await page.click('button:has-text("Stop all")');
  await page.waitForTimeout(300);
  console.log('Live bar after stop all:', await page.locator('text=Stop all').count());

  // Studio: live pitch with fake mic (Chromium fake device emits a periodic beep)
  await page.goto(BASE + '/studio');
  await page.selectOption('#sa-select', '48');
  await page.click('button:has-text("Start listening")');
  await page.waitForSelector('text=Listening');
  let seen = new Set();
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(100);
    const hz = await page.locator('dt:has-text("Frequency") + dd').innerText();
    if (hz !== '—') seen.add(hz);
  }
  console.log('FREQS seen (sample):', [...seen].slice(0, 8));
  await page.screenshot({ path: OUT + '/08-studio-sargam.png', fullPage: true });
  await page.click('button[role=radio]:has-text("Western")');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '/09-studio-western.png' });
  await page.click('button:has-text("Play drone")');
  await page.waitForSelector('text=Drone playing');
  await page.click('button:has-text("Stop drone")');

  // Navigate away -> mic must stop
  await page.click('nav[aria-label=Primary] >> text=Progress');
  await page.waitForURL('**/progress');
  await page.waitForTimeout(300);
  console.log('Live bar after leaving studio:', await page.locator('text=Microphone is on').count());
  await page.screenshot({ path: OUT + '/10-progress.png' });
  for (const p of ['voice', 'routine', 'settings']) {
    await page.goto(BASE + '/' + p);
    await page.waitForTimeout(400);
    await page.screenshot({ path: OUT + `/11-${p}.png`, fullPage: true });
  }

  // Mobile
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, permissions: ['microphone', 'camera'] });
  const mp = await m.newPage();
  mp.on('pageerror', e => errors.push('M PAGEERROR ' + e.message));
  await mp.goto(BASE + '/');
  await mp.screenshot({ path: OUT + '/20-m-welcome.png' });
  await mp.evaluate(() => localStorage.setItem('vocaliq:v1:profile', JSON.stringify({schemaVersion:1,displayName:'Asha',experience:'beginner',styles:['pop'],goals:['range'],dailyMinutes:15,cameraAnalysis:false,a4:440,saMidi:null,notation:'western',createdAt:'x',updatedAt:'x'})));
  await mp.reload();
  await mp.waitForTimeout(500);
  await mp.screenshot({ path: OUT + '/21-m-dashboard.png', fullPage: true });
  await mp.goto(BASE + '/studio');
  await mp.click('button:has-text("Start listening")');
  await mp.waitForTimeout(1500);
  await mp.screenshot({ path: OUT + '/22-m-studio.png', fullPage: true });

  // Delete data
  await page.goto(BASE + '/settings');
  await page.click('button:has-text("Delete all local data")');
  await page.click('button:has-text("Delete"):not(:has-text("all"))');
  await page.waitForTimeout(300);
  console.log('Profile after delete:', await page.evaluate(() => localStorage.getItem('vocaliq:v1:profile')));

  console.log('ERRORS:', JSON.stringify(errors, null, 1));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
