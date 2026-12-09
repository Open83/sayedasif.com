#!/usr/bin/env node
/*
 * Writes sitemap.xml from the pages themselves, so it cannot list a page that does not exist or miss one that does.
 *
 *   node scripts/sitemap/build.js           write sitemap.xml
 *   node scripts/sitemap/build.js --check   report what differs (exit 1), write nothing
 *   node scripts/sitemap/build.js --list    table of every page: current lastmod, new lastmod and where it came from
 *   node scripts/sitemap/build.js --explain for pages with a dateModified: every commit AFTER it that changed <main>,
 *                                           with what text was added and removed (to decide whether to bump dateModified)
 *
 * Pages: every .html file in the site that is indexable. A page with <meta name="robots" content="...noindex...">
 * (404.html, the privacy notice) is left out. The URL is the folder (/blog/x/) or the file path.
 *
 * <lastmod>:
 *   1. the page's own dateModified, when its JSON-LD states one (blog posts, case studies, /api-testing/, ERPNext);
 *   2. otherwise the date of the newest commit that changed the page's visible content: the text inside <main>.
 *      Not content, so not counted: anything in <head> (title, meta, og/twitter tags, JSON-LD), the shared header and
 *      footer, HTML comments, scripts, styles, inline SVG covers, markup and class changes, and whitespace.
 *      (External bug reports and checklist tables are visible text and do count.)
 *
 * Rule 2 needs the git history. In a shallow clone or a folder without history those dates cannot be known: --check then
 * compares only the URL list and the dateModified dates, and says so (CI checks out full history, see verify.yml).
 * Commit page changes first: only committed history is read.
 *
 * VERIFY_ROOT=<dir> points it at another copy of the site, like the verify suite. No dependencies. Not deployed.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(process.env.VERIFY_ROOT || path.join(__dirname, '..', '..'));
const SITE = 'https://sayedasif.com';
const SKIP = new Set(['.git', 'node_modules', 'scripts', 'drafts', 'design-exploration', '.backup_before_global_update', '.playwright-mcp', 'tests']);
const FIRST = ['/', '/about/', '/proof-of-work/', '/evidence/', '/api-testing/', '/services/', '/resume/', '/contact/'];
const check = process.argv.includes('--check');
const list = process.argv.includes('--list');
const explain = process.argv.includes('--explain');

// ---------------------------------------------------------------------------------------------- pages
function htmlFiles(dir = ROOT, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory() && fs.existsSync(path.join(f, '.git'))) continue; // a separate repo, not part of the site
    if (e.isDirectory()) htmlFiles(f, out); else if (e.name.endsWith('.html')) out.push(f);
  }
  return out;
}

const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const urlOf = (r) => '/' + r.replace(/(^|\/)index\.html$/, '$1');
const isNoindex = (html) => /<meta\s+name="robots"\s+content="[^"]*noindex/i.test(html);

function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { out.push(JSON.parse(m[1])); } catch { /* an invalid block is reported by verify check 16, not here */ }
  }
  return out;
}

// the page's own dateModified: top-level nodes only (a Blog node's posts carry their own dates)
function dateModified(html) {
  const dates = [];
  for (const block of jsonLd(html)) {
    for (const node of block['@graph'] || [block]) {
      if (typeof node.dateModified === 'string' && /^\d{4}-\d{2}-\d{2}/.test(node.dateModified)) dates.push(node.dateModified.slice(0, 10));
    }
  }
  return dates.sort().pop() || null;
}

// ---------------------------------------------------------------------------------------------- the page's visible content
const BLOCK = /<\/?(?:p|div|li|ul|ol|dl|dt|dd|h[1-6]|tr|td|th|table|thead|tbody|caption|section|article|header|footer|nav|aside|figure|figcaption|pre|blockquote|details|summary|form|label|button|br|hr|main)\b[^>]*>/gi;
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&rsquo;': '’', '&lsquo;': '‘', '&ldquo;': '“', '&rdquo;': '”', '&middot;': '·', '&mdash;': '—', '&ndash;': '–', '&bull;': '•', '&hellip;': '…', '&rarr;': '→' };

// the visible text inside <main>, one entry per block element; [] when the page has no <main>
function visibleLines(text) {
  let t = text.replace(/\r\n/g, '\n');
  const a = t.search(/<main\b/i), b = t.lastIndexOf('</main>');
  if (a < 0 || b < a) return [];
  t = t.slice(a, b);
  t = t.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, '')
    .replace(BLOCK, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e.toLowerCase()] || e);
  return t.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// ---------------------------------------------------------------------------------------------- git
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
const gitOrNull = (args) => { try { return git(args); } catch { return null; } };

function history() {
  try {
    if (git(['rev-parse', '--is-inside-work-tree']).trim() !== 'true') return { ok: false, why: 'not a git work tree' };
    if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') return { ok: false, why: 'shallow clone' };
    git(['rev-parse', '--verify', 'HEAD']);
    // the root of the repository must be the site folder, or paths below would not match
    const same = (x, y) => { const n = (p) => fs.realpathSync(p).replace(/[\\/]+$/, ''); return process.platform === 'win32' ? n(x).toLowerCase() === n(y).toLowerCase() : n(x) === n(y); };
    if (!same(git(['rev-parse', '--show-toplevel']).trim(), ROOT)) return { ok: false, why: 'the site is not the repository root' };
    return { ok: true };
  } catch { return { ok: false, why: 'no git history' }; }
}

// every commit that changed the page's visible content, newest first: { sha, date, subject, added, removed }
function contentCommits(file, { stopAt } = {}) {
  const out = [];
  const log = gitOrNull(['log', '--no-merges', '--format=%H\t%as\t%s', '--', file]);
  if (!log) return out;
  for (const line of log.trim().split('\n').filter(Boolean)) {
    const [sha, date, subject] = line.split('\t');
    if (stopAt && date <= stopAt) break;
    const now = gitOrNull(['show', `${sha}:${file}`]);
    if (now === null) continue; // the commit deleted the file
    const before = gitOrNull(['show', `${sha}^:${file}`]);
    const a = before === null ? [] : visibleLines(before), b = visibleLines(now);
    if (a.join('\n') === b.join('\n')) continue;
    const had = new Set(a), has = new Set(b);
    out.push({ sha: sha.slice(0, 7), date, subject, added: b.filter((l) => !had.has(l)), removed: a.filter((l) => !has.has(l)) });
    if (!explain && !stopAt) break; // the newest one is enough
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- build
const hist = history();
const rows = [];
for (const f of htmlFiles()) {
  const html = fs.readFileSync(f, 'utf8');
  if (isNoindex(html)) continue;
  const r = rel(f), url = urlOf(r);
  const own = dateModified(html);
  const commit = hist.ok ? contentCommits(r)[0] || null : null; // newest commit that changed <main>
  let lastmod = null, source = '';
  if (own) { lastmod = own; source = 'dateModified'; }
  else if (commit) { lastmod = commit.date; source = `git ${commit.sha}`; }
  else { source = hist.ok ? 'no content commit' : `unknown (${hist.why})`; }
  rows.push({ url, file: r, lastmod, source, commit, own });
}
rows.sort((a, b) => {
  const i = FIRST.indexOf(a.url), j = FIRST.indexOf(b.url);
  if (i >= 0 || j >= 0) return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
  return a.url < b.url ? -1 : 1;
});

const SITEMAP = path.join(ROOT, 'sitemap.xml');
const current = fs.existsSync(SITEMAP) ? fs.readFileSync(SITEMAP, 'utf8') : '';
const eol = current.includes('\r\n') ? '\r\n' : '\n';
const currentDates = Object.fromEntries([...current.replace(/\r\n/g, '\n').matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1], m[2]]));
const currentLocs = [...current.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

if (explain) {
  let n = 0;
  for (const r of rows.filter((x) => x.own)) {
    const later = hist.ok ? contentCommits(r.file, { stopAt: r.own }) : [];
    if (!later.length) continue;
    n++;
    console.log(`\n${r.url}  dateModified ${r.own}; <main> changed after it in ${later.length} commit(s):`);
    for (const c of later) {
      console.log(`  ${c.date} ${c.sha} ${c.subject}`);
      for (const l of c.removed.slice(0, 4)) console.log(`      - ${l.slice(0, 150)}`);
      for (const l of c.added.slice(0, 4)) console.log(`      + ${l.slice(0, 150)}`);
      if (c.removed.length > 4 || c.added.length > 4) console.log(`      (${c.removed.length} line(s) removed, ${c.added.length} added in total)`);
    }
  }
  console.log(`\n${n} page(s) with <main> changes after their dateModified.`);
  process.exit(0);
}

if (list) {
  const w = Math.max(...rows.map((r) => r.url.length));
  console.log(`${'URL'.padEnd(w)}  ${'current'.padEnd(10)}  ${'new'.padEnd(10)}  source`);
  for (const r of rows) {
    const cur = currentDates[SITE + r.url] || '(none)';
    const mark = r.lastmod && cur !== r.lastmod ? ' *' : '';
    const extra = r.own && r.commit && r.commit.date > r.own ? `  [<main> last changed ${r.commit.date}]` : '';
    console.log(`${r.url.padEnd(w)}  ${cur.padEnd(10)}  ${(r.lastmod || '?').padEnd(10)}  ${r.source}${extra}${mark}`);
  }
  console.log(`\n${rows.length} pages. * = lastmod changes.`);
  process.exit(0);
}

const lines = ['<?xml version="1.0" encoding="UTF-8"?>',
  '<!-- Generated by scripts/sitemap/build.js from the pages and the git history. Edit the pages, not this file. -->',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
for (const r of rows) {
  // where a date cannot be computed (no history), keep the one already published rather than invent one
  const lastmod = r.lastmod || currentDates[SITE + r.url];
  lines.push('    <url>', `        <loc>${SITE}${r.url}</loc>`, ...(lastmod ? [`        <lastmod>${lastmod}</lastmod>`] : []), '    </url>');
}
lines.push('</urlset>', '');
const next = lines.join(eol);

if (check) {
  const problems = [];
  const want = rows.map((r) => SITE + r.url);
  for (const u of want) if (!currentLocs.includes(u)) problems.push(`missing from sitemap.xml: ${u}`);
  for (const u of currentLocs) if (!want.includes(u)) problems.push(`in sitemap.xml but not an indexable page: ${u}`);
  const skipped = [];
  for (const r of rows) {
    const cur = currentDates[SITE + r.url];
    if (!r.lastmod) { skipped.push(r.url); continue; }
    if (cur !== r.lastmod) problems.push(`${r.url}: lastmod ${cur || '(none)'}, should be ${r.lastmod} (${r.source})`);
  }
  if (!current.includes('Generated by scripts/sitemap/build.js') && !problems.length) problems.push('sitemap.xml was not written by this script');
  if (skipped.length) console.log(`note: ${skipped.length} lastmod date(s) not checked: ${hist.ok ? 'no content commit' : hist.why} (${skipped.join(', ')})`);
  if (problems.length) { console.error('sitemap.xml is out of date:\n  - ' + problems.join('\n  - ') + '\nRun: node scripts/sitemap/build.js'); process.exit(1); }
  console.log(`sitemap.xml matches the pages: ${rows.length} URLs, ${rows.length - skipped.length} lastmod dates checked`);
} else {
  if (next === current) console.log(`sitemap.xml already up to date (${rows.length} URLs)`);
  else { fs.writeFileSync(SITEMAP, next); console.log(`wrote sitemap.xml (${rows.length} URLs)`); }
}
