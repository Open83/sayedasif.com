// Records 1920x1080 screen clips with Playwright's recordVideo for the intro video.
// Pages from sayedasif.com are served from this repository (local copy of the site), so the clips show the current build.
// Skipped on purpose: the homepage hero (it shows a photo) and anything that needs a sign-in.
//
//   node scripts/record-footage.mjs            records every clip into footage/
//   node scripts/record-footage.mjs report     only the Playwright report clip
//
// The Playwright report clip needs the report to exist and be served first:
//   (in the Razorpay repo)  npm run test:ci   then   npx playwright show-report --port 9323
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '..', 'footage');
const tmp = path.resolve(here, '..', 'footage', '_tmp');
fs.mkdirSync(tmp, { recursive: true });

const PORT = 8130;
const SITE = `http://127.0.0.1:${PORT}`;
const only = process.argv[2];

const server = spawn(process.execPath, [path.resolve(here, '..', '..', 'scripts', 'verify', 'serve.js'), String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));

// Eased scroll by requestAnimationFrame. The site sets scroll-behavior:smooth, which makes scrollTo() unreliable, so it is switched off.
async function glide(page, to, ms) {
  await page.evaluate(({ to, ms }) => new Promise((res) => {
    document.documentElement.style.scrollBehavior = 'auto';
    const from = window.scrollY, d = to - from, t0 = performance.now();
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    (function step(now) {
      const p = Math.min(1, (now - t0) / ms);
      window.scrollTo({ top: from + d * ease(p), behavior: 'instant' });
      p < 1 ? requestAnimationFrame(step) : res();
    })(t0);
  }), { to, ms });
}
const offsetOf = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + window.scrollY : null; }, sel);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const clips = {
  // Razorpay case study page: top, then down through the scenarios.
  async 'razorpay-case-study'(page) {
    await page.goto(`${SITE}/projects/razorpay-payment-gateway-qa-automation/`, { waitUntil: 'load' });
    await pause(1500);
    const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const anchor = (await offsetOf(page, '#payment-scenarios')) ?? h * 0.3;
    await glide(page, Math.max(0, anchor - 80), 5000);
    await pause(1500);
    await glide(page, Math.min(h, anchor + 1800), 9000);
    await pause(1500);
  },
  // Evidence page: the DEF-002 defect report, then the coverage matrix.
  async 'evidence-defect-and-matrix'(page) {
    await page.goto(`${SITE}/evidence/`, { waitUntil: 'load' });
    await pause(1200);
    const d = await offsetOf(page, '#defect-report');
    await glide(page, d - 80, 3500);
    await pause(1500);
    await glide(page, d + 900, 9000);
    await pause(1200);
    const m = await offsetOf(page, '#coverage-matrix');
    await glide(page, m - 80, 5000);
    await pause(1200);
    await glide(page, m + 900, 7000);
    await pause(1200);
  },
  // The public GitHub repository (no sign-in needed).
  async 'github-repo'(page) {
    await page.goto('https://github.com/Open83/Razorpay-Payment-Gateway---QA---Automation', { waitUntil: 'load' });
    await pause(2500);
    const signin = await page.locator('input[name="login"], form[action="/session"]').count();
    if (signin) throw new Error('GitHub asked for a sign-in: clip skipped');
    await glide(page, 500, 4500);
    await pause(1500);
    await glide(page, 1600, 8000);
    await pause(1500);
  },
  // The Playwright HTML report of a local run of the CI-safe suite, served on port 9323.
  async 'playwright-report'(page) {
    await page.goto('http://localhost:9323/', { waitUntil: 'load' });
    await pause(2500);
    await glide(page, 400, 5000);
    await pause(2500);
    await glide(page, 0, 2500);
    await pause(1000);
  },
};

const browser = await chromium.launch();
const skipped = [];
for (const [name, run] of Object.entries(clips)) {
  if (only && !name.includes(only)) continue;
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    recordVideo: { dir: tmp, size: { width: 1920, height: 1080 } },
  });
  const page = await ctx.newPage();
  const vid = page.video();
  let ok = true;
  try { await run(page); } catch (e) { ok = false; skipped.push(`${name}: ${e.message.split('\n')[0]}`); }
  await ctx.close();
  const file = await vid.path();
  if (ok) fs.renameSync(file, path.join(out, `${name}.webm`)); else fs.rmSync(file, { force: true });
  console.log(ok ? `recorded ${name}` : `SKIPPED ${name}`);
}
await browser.close();
server.kill();
fs.rmSync(tmp, { recursive: true, force: true });
if (skipped.length) console.log('Skipped:\n  ' + skipped.join('\n  '));
