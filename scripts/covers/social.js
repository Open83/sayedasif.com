/*
 * Social images for blog posts and case studies, and the head tags that point at them. Used by build.js.
 *
 *   image   scripts/covers/social-template.html + social.json  ->  image/og/<slug>.png (1200x630)
 *           title = the page's own <title>; subtitle and eyebrow come from social.json
 *   tags    og:image, og:image:width/height/type/alt and twitter:image on each page in social.json;
 *           twitter:image = og:image on every other page that has an og:image (the fallback og-share.jpg)
 *
 * build.js writes the tags (build.js --check only reports); build.js --og or --og=<slug> renders the PNGs.
 * No dependencies of its own: rendering borrows Playwright and sharp from scripts/verify.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const { pages: SOCIAL } = require('./social.json');
const SITE = 'https://sayedasif.com';
const SKIP = new Set(['.git', 'node_modules', 'scripts', 'drafts', 'design-exploration', '.backup_before_global_update', '.playwright-mcp']);
const W = 1200, H = 630;

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&rsquo;/g, '’').replace(/&#39;/g, "'");
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');

const pageFile = (url) => path.join(ROOT, url, 'index.html');
const pageTitle = (html) => {
  const m = html.match(/<title>([^<]*)<\/title>/);
  if (!m) throw new Error('page has no <title>');
  return decode(m[1]).trim();
};

function entries() {
  return SOCIAL.map((p) => {
    const html = fs.readFileSync(pageFile(p.page), 'utf8');
    const title = pageTitle(html);
    return { ...p, title, file: `${p.slug}.png`, url: `${SITE}/image/og/${p.slug}.png`, alt: `${title}. ${p.subtitle}` };
  });
}

// ---------------------------------------------------------------------------------------------- head tags
// <meta property|name="NAME" content="..."> in one line or split over lines
const tagRx = (attr, name) => new RegExp(`(<meta\\s+${attr}="${name}"\\s+content=")([^"]*)(")`);

function setTag(text, attr, name, value, problems, where) {
  const rx = tagRx(attr, name);
  const m = text.match(rx);
  if (!m) { problems.push(`${where}: <meta ${attr}="${name}"> not found`); return text; }
  return m[2] === value ? text : text.replace(rx, (_, a, _old, b) => a + value + b);
}

// twitter:image: set it, or insert it after twitter:description when the page has none
function setTwitterImage(text, value, problems, where) {
  const rx = tagRx('name', 'twitter:image');
  if (rx.test(text)) return setTag(text, 'name', 'twitter:image', value, problems, where);
  const desc = /<meta\s+name="twitter:description"\s+content="[^"]*"\s*>/.exec(text);
  if (!desc) { problems.push(`${where}: no twitter:description to insert twitter:image after`); return text; }
  const lineStart = text.lastIndexOf('\n', desc.index) + 1;
  const indent = /^[ \t]*/.exec(text.slice(lineStart))[0];
  const end = desc.index + desc[0].length;
  return text.slice(0, end) + `\n${indent}<meta name="twitter:image" content="${value}">` + text.slice(end);
}

function pagesOnDisk(dir = ROOT, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory() && fs.existsSync(path.join(f, '.git'))) continue; // a separate repo, not part of the site
    if (e.isDirectory()) pagesOnDisk(f, out); else if (e.name.endsWith('.html')) out.push(f);
  }
  return out;
}

function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.length < 24 || b.toString('latin1', 1, 4) !== 'PNG') return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

// Returns { differs, problems, written }. check=true writes nothing.
function syncTags(check) {
  const problems = [], differing = [];
  let written = 0;
  const mine = new Map(entries().map((e) => [path.normalize(pageFile(e.page)), e]));
  const apply = (file, fn) => {
    const raw = fs.readFileSync(file, 'utf8');
    const crlf = raw.includes('\r\n');
    const text = raw.replace(/\r\n/g, '\n');
    const where = path.relative(ROOT, file).split(path.sep).join('/');
    const next = fn(text, where);
    if (next === text) return;
    differing.push(where);
    if (!check) { fs.writeFileSync(file, crlf ? next.replace(/\n/g, '\r\n') : next); written++; }
  };

  for (const e of mine.values()) {
    const img = path.join(ROOT, 'image', 'og', e.file);
    const size = fs.existsSync(img) ? pngSize(img) : null;
    if (!size) problems.push(`image/og/${e.file} is missing or not a PNG: run node scripts/covers/build.js --og=${e.slug}`);
    else if (size.w !== W || size.h !== H) problems.push(`image/og/${e.file} is ${size.w}x${size.h}, not ${W}x${H}`);
    apply(pageFile(e.page), (t, where) => {
      let o = t;
      o = setTag(o, 'property', 'og:image', e.url, problems, where);
      o = setTag(o, 'property', 'og:image:width', String(W), problems, where);
      o = setTag(o, 'property', 'og:image:height', String(H), problems, where);
      o = setTag(o, 'property', 'og:image:type', 'image/png', problems, where);
      o = setTag(o, 'property', 'og:image:alt', escAttr(e.alt), problems, where);
      return setTwitterImage(o, e.url, problems, where);
    });
  }

  // every other page with an og:image: twitter:image is the same file
  for (const file of pagesOnDisk()) {
    if (mine.has(path.normalize(file))) continue;
    const m = /<meta\s+property="og:image"\s+content="([^"]*)"/.exec(fs.readFileSync(file, 'utf8'));
    if (!m) continue;
    apply(file, (t, where) => setTwitterImage(t, m[1], problems, where));
  }
  return { differing, problems, written };
}

// ---------------------------------------------------------------------------------------------- PNGs
const fontFaces = () => {
  const face = (family, file, weight) => `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'assets', 'fonts', file)).toString('base64')}) format("woff2")}`;
  return [
    face('Source Serif 4', 'source-serif-4-latin-wght.woff2', '200 900'),
    face('IBM Plex Sans', 'ibm-plex-sans-latin-wght.woff2', '100 700'),
    face('IBM Plex Mono', 'ibm-plex-mono-latin-400.woff2', '400'),
    face('IBM Plex Mono', 'ibm-plex-mono-latin-500.woff2', '500 700'),
  ].join('');
};

const titlePx = (t) => (t.length <= 36 ? 76 : t.length <= 52 ? 68 : 62);

function fill(template, e, fonts) {
  const out = template
    .replace('{{FONTS}}', () => fonts)
    .replace('{{TITLE_PX}}', String(titlePx(e.title)))
    .replace('{{EYEBROW}}', () => esc(e.eyebrow))
    // keep "62-Case" and "47-Test" on one line
    .replace('{{TITLE}}', () => esc(e.title).replace(/\b\d+-[A-Za-z]+\b/g, (m) => `<span style="white-space:nowrap">${m}</span>`))
    .replace('{{SUBTITLE}}', () => esc(e.subtitle));
  if (/{{[A-Z_]+}}/.test(out)) throw new Error(`${e.slug}: an unfilled placeholder is left in the template`);
  return out;
}

async function renderImages(only, { chromium, sharp }) {
  const list = entries().filter((e) => !only || e.slug === only);
  if (!list.length) return 0;
  const template = fs.readFileSync(path.join(__dirname, 'social-template.html'), 'utf8');
  const fonts = fontFaces();
  const outDir = path.join(ROOT, 'image', 'og');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const e of list) {
      const page = await browser.newPage({ viewport: { width: W, height: H } });
      await page.setContent(fill(template, e, fonts));
      await page.evaluate(() => document.fonts.ready);
      // fail loudly instead of shipping a clipped or overlapping image
      const fit = await page.evaluate(() => {
        const r = (id) => document.getElementById(id).getBoundingClientRect();
        return { subtitleBottom: r('subtitle').bottom, footTop: r('foot').top, titleRight: r('title').right,
          loaded: ['Source Serif 4', 'IBM Plex Sans', 'IBM Plex Mono'].every((fam) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === fam && f.status === 'loaded')) };
      });
      if (!fit.loaded) throw new Error(`${e.slug}: a site font did not load`);
      if (fit.subtitleBottom > fit.footTop - 20) throw new Error(`${e.slug}: text runs into the footer (subtitle ends at ${Math.round(fit.subtitleBottom)}px, footer starts at ${Math.round(fit.footTop)}px); shorten the subtitle`);
      const png = await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H } });
      const file = path.join(outDir, e.file);
      await sharp(png).png({ palette: true, quality: 90, effort: 10 }).toFile(file);
      console.log(`og: image/og/${e.file} ${(fs.statSync(file).size / 1024).toFixed(1)} KB  "${e.title}"`);
      await page.close();
    }
  } finally { await browser.close(); }
  return list.length;
}

module.exports = { entries, syncTags, renderImages, slugs: () => SOCIAL.map((p) => p.slug) };
