#!/usr/bin/env node
/*
 * Puts a rendered intro video on the site. Run it AFTER choosing a version:
 *
 *   node scripts/video/embed.js --version A      captions only (no audio, no track)
 *   node scripts/video/embed.js --version B      AI narrator, with intro.en.vtt
 *   node scripts/video/embed.js --check          report whether the files and the blocks are in place
 *   node scripts/video/embed.js --remove         take the blocks and files out again
 *
 * What it does:
 *   - copies video/out/intro-captions.mp4 (A) or intro-narrated.mp4 (B) to assets/video/intro.mp4, the poster to
 *     assets/video/intro-poster.jpg, and for B writes assets/video/intro.en.vtt from video/src/timings.generated.json
 *   - writes the block between <!-- video:begin --> and <!-- video:end --> on Home (after the hero stats) and on Services
 *     (under the "Proof of Work You Can Inspect" heading): <video controls preload="none" playsinline poster>, a collapsible
 *     transcript, and VideoObject JSON-LD. No autoplay. The video is 16:9, so its space is reserved and the page does not jump.
 * The video project itself (video/) is never deployed: it is listed in .vercelignore.
 */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'video', 'out');
const DEST = path.join(ROOT, 'assets', 'video');
const FPS = 30;
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const version = argv.includes('--version') ? argv[argv.indexOf('--version') + 1] : null;

const BEGIN = '<!-- video:begin -->';
const END = '<!-- video:end -->';
const MARK = new RegExp(`[ \\t]*${BEGIN}[\\s\\S]*?${END}\\r?\\n?`, 'g');

const PAGES = [
  { file: 'index.html', where: 'home' },
  { file: 'services/index.html', where: 'services' },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const read = (f) => fs.readFileSync(f, 'utf8');
const crlfWrite = (f, s, crlf) => fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);

function durationSeconds(file) {
  const probe = path.join(ROOT, 'video', 'node_modules', 'ffprobe-static', 'bin', 'win32', 'x64', 'ffprobe.exe');
  const bin = fs.existsSync(probe) ? probe : 'ffprobe';
  const o = cp.execFileSync(bin, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' });
  return Number(o.trim());
}
const iso = (s) => { const m = Math.floor(s / 60); const sec = Math.round(s - m * 60); return `PT${m}M${sec}S`; };
const stamp = (t) => { const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t - h * 3600 - m * 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`; };

function transcriptHtml(ver, timings) {
  if (ver === 'B') {
    return timings.scenes.map((s) => `<p><strong>${esc(s.title)}.</strong> ${s.sentences.map((x) => esc(x.caption)).join(' ')}</p>`).join('\n                ');
  }
  return '<p>This version has no narration. Its on-screen text: Sayed Asif, Software QA Engineer. API, payment &amp; end-to-end testing, Playwright. In QA since December 2024, on payment, CRM and logistics platforms, plus public test projects anyone can inspect. A Razorpay Test Mode checkout: order, payment signature verification, webhook, HMAC check, order state; 34 of the 37 tests run in CI. DEF-002: valid webhooks were rejected because the body parser ran before the signature check; the root cause was found, fixed and covered by regression tests (a defect in the demo app built as the test target). How the work goes: scope agreed first, Playwright tests, CI, proof the tests can fail, a results report. Book a free 15-min scoping call: cal.com/asif-sayed-qwak4a/15min, sayedasif.com.</p>';
}

function block(where, ver, seconds, timings, name, desc) {
  const track = ver === 'B' ? '\n                    <track kind="captions" srclang="en" label="English" src="/assets/video/intro.en.vtt" default>' : '';
  const ld = {
    '@context': 'https://schema.org', '@type': 'VideoObject', name, description: desc,
    thumbnailUrl: 'https://sayedasif.com/assets/video/intro-poster.jpg', uploadDate: '2026-12-10',
    contentUrl: 'https://sayedasif.com/assets/video/intro.mp4', duration: iso(seconds), inLanguage: 'en',
    publisher: { '@type': 'Person', '@id': 'https://sayedasif.com/#person', name: 'Sayed Asif' },
  };
  const video = `<div class="video-frame">
                <video controls preload="none" playsinline poster="/assets/video/intro-poster.jpg" width="1920" height="1080" aria-label="${esc(name)}">
                    <source src="/assets/video/intro.mp4" type="video/mp4">${track}
                    <p>Your browser cannot play this video. <a href="/assets/video/intro.mp4">Download it (MP4)</a>.</p>
                </video>
            </div>
            <details class="video-transcript">
                <summary>${ver === 'B' ? 'Transcript' : 'Text of the video'}</summary>
                ${transcriptHtml(ver, timings)}
            </details>
            <script type="application/ld+json">
            ${JSON.stringify(ld, null, 2).replace(/\n/g, '\n            ')}
            </script>`;
  if (where === 'home') {
    return `        ${BEGIN}
        <section id="walkthrough" class="section-padding video-section" aria-labelledby="walkthrough-heading">
            <div class="container">
                <header class="section-head">
                    <p class="kicker">Walkthrough</p>
                    <h2 id="walkthrough-heading" class="section-title">Watch a short walkthrough</h2>
                    <p class="section-intro">One public project, the Razorpay payment gateway QA, and a defect it found. ${ver === 'B' ? 'Narrated by an AI voice, with captions.' : 'No sound needed: the text is on screen.'}</p>
                </header>
            ${video}
            </div>
        </section>
        ${END}
`;
  }
  return `                ${BEGIN}
                <div class="video-block">
            ${video}
                </div>
                ${END}
`;
}

function removeAll() {
  for (const p of PAGES) {
    const f = path.join(ROOT, p.file);
    const raw = read(f); const crlf = raw.includes('\r\n');
    crlfWrite(f, raw.replace(/\r\n/g, '\n').replace(MARK, ''), crlf);
  }
  fs.rmSync(DEST, { recursive: true, force: true });
  console.log('video blocks and assets/video removed');
}

if (flag('remove')) { removeAll(); process.exit(0); }

if (flag('check')) {
  const have = ['intro.mp4', 'intro-poster.jpg'].every((n) => fs.existsSync(path.join(DEST, n)));
  const blocks = PAGES.map((p) => read(path.join(ROOT, p.file)).includes(BEGIN));
  console.log(`files in assets/video: ${have ? 'yes' : 'no'}; blocks on Home and Services: ${blocks.join(', ')}; narrated: ${fs.existsSync(path.join(DEST, 'intro.en.vtt'))}`);
  process.exit(have && blocks.every(Boolean) || (!have && !blocks.some(Boolean)) ? 0 : 1);
}

if (version !== 'A' && version !== 'B') { console.error('usage: node scripts/video/embed.js --version A|B  (or --check, --remove)'); process.exit(2); }

const src = path.join(OUT, version === 'A' ? 'intro-captions.mp4' : 'intro-narrated.mp4');
const poster = path.join(OUT, 'poster.jpg');
for (const f of [src, poster]) if (!fs.existsSync(f)) { console.error('missing ' + path.relative(ROOT, f) + ': render it first (see video/package.json)'); process.exit(2); }
const timings = JSON.parse(read(path.join(ROOT, 'video', 'src', 'timings.generated.json')));

fs.rmSync(DEST, { recursive: true, force: true });
fs.mkdirSync(DEST, { recursive: true });
fs.copyFileSync(src, path.join(DEST, 'intro.mp4'));
fs.copyFileSync(poster, path.join(DEST, 'intro-poster.jpg'));
const seconds = durationSeconds(path.join(DEST, 'intro.mp4'));

if (version === 'B') {
  let t0 = 0; const cues = [];
  for (const s of timings.scenes) {
    for (const x of s.sentences) cues.push(`${stamp(t0 + x.start)} --> ${stamp(t0 + x.end)}\n${x.caption}`);
    t0 += Math.round(s.duration * FPS) / FPS;
  }
  fs.writeFileSync(path.join(DEST, 'intro.en.vtt'), 'WEBVTT\n\n' + cues.map((c, i) => `${i + 1}\n${c}`).join('\n\n') + '\n');
}

const NAME = 'Sayed Asif: a walkthrough of the Razorpay payment gateway QA project';
const DESC = 'Under two minutes on one public QA project: a Razorpay Test Mode checkout tested with Playwright, a webhook defect (DEF-002) found, fixed and covered by regression tests, and how the work is done.';
for (const p of PAGES) {
  const f = path.join(ROOT, p.file);
  const raw = read(f); const crlf = raw.includes('\r\n');
  let s = raw.replace(/\r\n/g, '\n').replace(MARK, '');
  const b = block(p.where, version, seconds, timings, NAME, DESC);
  if (p.where === 'home') {
    const stats = s.indexOf('aria-label="Proof at a glance"');
    const end = s.indexOf('</section>', stats) + '</section>\n'.length;
    if (stats < 0) throw new Error('hero stats section not found on Home');
    s = s.slice(0, end) + '\n' + b + s.slice(end);
  } else {
    const h = s.indexOf('id="proof-heading"');
    const end = s.indexOf('</header>', h) + '</header>\n'.length;
    if (h < 0) throw new Error('proof heading not found on Services');
    s = s.slice(0, end) + '\n' + b + s.slice(end);
  }
  crlfWrite(f, s, crlf);
}
console.log(`embedded version ${version}: ${seconds.toFixed(1)} s, ${(fs.statSync(path.join(DEST, 'intro.mp4')).size / 1048576).toFixed(2)} MB`);
