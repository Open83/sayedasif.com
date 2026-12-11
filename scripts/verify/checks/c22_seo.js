'use strict';
/*
 * 22. SEO regression, indexable pages only (a page with robots noindex, such as the privacy notice and the 404, is left out):
 *   - title under 65 characters (uniqueness and the 50-160 character description are in check 16)
 *   - twitter:image present, and the same file as og:image, wherever og:image is
 *   - the JSON-LD of every page has exactly the expected top-level @type set, and an Article / BlogPosting / TechArticle
 *     image equals the page's og:image
 *   - /blog/: every post is in sitemap.xml, linked from the listing, and listed in the Blog JSON-LD with the same
 *     url, headline, datePublished and dateModified as the post's own BlogPosting
 *   - sitemap.xml equals what scripts/sitemap/build.js writes (its --check)
 *   - crawl from the homepage: every internal <a> link answers 200 with no redirect, every #fragment exists on its target,
 *     and every indexable page is reachable by links (no orphan)
 *
 * Deliberately NOT checked: that <main> has not changed after a page's dateModified. Whether a change is worth a new
 * dateModified is an editorial decision (navigation, breadcrumbs and added cross-links are not), not a rule.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { result } = require('../lib/report');
const { decodeEntities } = require('../lib/site');

const SITE = 'https://sayedasif.com';

// Exact set of top-level JSON-LD @types per kind of page. A page that matches no row fails: a new kind of page needs a decision.
const EXPECT = [
  [/^\/$/, ['Person', 'VideoObject', 'WebSite']], // VideoObject: the intro video embedded by scripts/video/embed.js
  [/^\/about\/$/, ['ProfilePage']],
  [/^\/blog\/$/, ['Blog']],
  [/^\/blog\/[^/]+\/$/, ['BlogPosting', 'BreadcrumbList']],
  [/^\/projects\/[^/]+\/$/, ['BreadcrumbList', 'TechArticle']],
  [/^\/case-studies\/[^/]+\/$/, ['BreadcrumbList', 'TechArticle']],
  [/^\/api-testing\/$/, ['BreadcrumbList', 'TechArticle']],
  [/^\/(proof-of-work|evidence|resume)\/$/, ['BreadcrumbList']],
  [/^\/services\/$/, ['BreadcrumbList', 'Service', 'VideoObject']],
  [/^\/contact\/$/, ['FAQPage']],
];
const ARTICLE = new Set(['Article', 'BlogPosting', 'TechArticle']);

const topNodes = (jsonld) => {
  const out = [];
  for (const j of jsonld) {
    let data;
    try { data = JSON.parse(j); } catch { continue; } // an invalid block is reported by check 16
    for (const n of Array.isArray(data['@graph']) ? data['@graph'] : [data]) out.push(n);
  }
  return out;
};
const typesOf = (node) => [].concat(node['@type'] || []);

async function run(ctx) {
  const r = result(22, 'SEO: title length, twitter/og image, schema types and images, blog index, sitemap script, crawl');
  const { baseUrl } = ctx;
  const models = await ctx.models();
  const pages = ctx.pages.filter((p) => p.url !== '/404.html' && models[p.url] && !/noindex/i.test(models[p.url].robots || ''));

  // ------------------------------------------------------------ titles
  const longTitles = pages.filter((p) => models[p.url].title.trim().length >= 65).map((p) => `${p.url}: ${models[p.url].title.trim().length}`);
  const longest = pages.map((p) => models[p.url].title.trim().length).sort((a, b) => b - a)[0];
  r.expect(longTitles.length === 0, `${pages.length} indexable pages: <title> is under 65 characters`, longTitles.slice(0, 4).join(' | ') || `longest ${longest}`);

  // ------------------------------------------------------------ twitter:image
  const twBad = pages.filter((p) => { const m = models[p.url]; return !m.ogImage || !m.twitterImage || m.twitterImage !== m.ogImage; })
    .map((p) => `${p.url}: og:image ${models[p.url].ogImage || 'missing'}, twitter:image ${models[p.url].twitterImage || 'missing'}`);
  r.expect(twBad.length === 0, 'twitter:image is present and is the same file as og:image on every indexable page', twBad.slice(0, 3).join(' | ') || `${pages.length} pages`);

  // ------------------------------------------------------------ JSON-LD types and article images
  const typeBad = [], imageBad = [];
  let articles = 0;
  for (const p of pages) {
    const m = models[p.url];
    const nodes = topNodes(m.jsonld);
    const row = EXPECT.find(([rx]) => rx.test(p.url));
    const got = [...new Set(nodes.flatMap(typesOf))].sort();
    if (!row) typeBad.push(`${p.url}: no expected @type set for this kind of page (add it to EXPECT in check 22)`);
    else if (got.join(',') !== row[1].join(',')) typeBad.push(`${p.url}: has ${got.join('+') || 'none'}, expected ${row[1].join('+')}`);
    for (const n of nodes.filter((x) => typesOf(x).some((t) => ARTICLE.has(t)))) {
      articles++;
      if (n.image !== m.ogImage) imageBad.push(`${p.url}: ${typesOf(n).join('/')} image ${n.image || 'missing'} is not og:image ${m.ogImage}`);
    }
  }
  r.expect(typeBad.length === 0, 'every page carries exactly the expected JSON-LD @types (Person+WebSite, ProfilePage, Blog, BlogPosting, TechArticle, BreadcrumbList, ...)', typeBad.slice(0, 4).join(' | ') || `${pages.length} pages`);
  r.expect(articles > 0 && imageBad.length === 0, `the image of every BlogPosting/TechArticle (${articles}) equals that page's og:image`, imageBad.slice(0, 3).join(' | ') || `${articles} articles`);

  // ------------------------------------------------------------ blog: sitemap, listing, Blog JSON-LD
  const posts = pages.filter((p) => /^\/blog\/[^/]+\/$/.test(p.url));
  const sitemap = fs.readFileSync(path.join(ctx.root, 'sitemap.xml'), 'utf8');
  const locs = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
  const index = models['/blog/'];
  const listed = new Set([...(index ? index.raw : '').matchAll(/\bhref="(\/blog\/[^/"#]+\/)"/g)].map((m) => m[1]));
  const blog = index ? topNodes(index.jsonld).find((n) => typesOf(n).includes('Blog')) : null;
  // schema.org's property is blogPost; the superseded "blogPosts" is not accepted
  const entries = new Map(((blog && blog.blogPost) || []).map((e) => [e.url, e]));
  const blogBad = [];
  if (blog && blog.blogPosts) blogBad.push('/blog/ JSON-LD uses the superseded "blogPosts"; the schema.org property is "blogPost"');
  for (const p of posts) {
    if (!locs.has(SITE + p.url)) blogBad.push(`${p.url}: not in sitemap.xml`);
    if (!listed.has(p.url)) blogBad.push(`${p.url}: not linked from /blog/`);
    const own = topNodes(models[p.url].jsonld).find((n) => typesOf(n).includes('BlogPosting'));
    const entry = entries.get(SITE + p.url);
    if (!entry) { blogBad.push(`${p.url}: not in the /blog/ JSON-LD`); continue; }
    if (!own) { blogBad.push(`${p.url}: no BlogPosting`); continue; }
    for (const k of ['headline', 'datePublished', 'dateModified']) {
      if (entry[k] !== own[k]) blogBad.push(`${p.url}: /blog/ says ${k} "${entry[k]}", the post says "${own[k]}"`);
    }
  }
  for (const url of entries.keys()) if (!posts.some((p) => SITE + p.url === url)) blogBad.push(`/blog/ JSON-LD lists ${url}, which is not a blog post page`);
  r.expect(posts.length > 0 && blogBad.length === 0, `all ${posts.length} blog posts are in sitemap.xml, linked from /blog/, and listed in its JSON-LD with the post's own headline and dates`, blogBad.slice(0, 4).join(' | ') || `${posts.length} posts`);

  // ------------------------------------------------------------ sitemap generator
  const gen = spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'sitemap', 'build.js'), '--check'], { env: { ...process.env, VERIFY_ROOT: ctx.root }, encoding: 'utf8' });
  const out = `${gen.stdout || ''}${gen.stderr || ''}`.trim().split('\n').filter(Boolean);
  const noteLine = out.find((l) => l.startsWith('note:'));
  r.expect(gen.status === 0, 'sitemap.xml equals the output of scripts/sitemap/build.js --check', gen.status === 0 ? out[out.length - 1] : out.slice(0, 4).join(' | '));
  if (noteLine) r.note(`sitemap generator: ${noteLine}`);

  // ------------------------------------------------------------ crawl from the homepage
  const seen = new Map(); // path -> { ids } for pages that answered 200 as HTML, or null
  const from = new Map([['/', '(start)']]);
  const queue = ['/'];
  const broken = [], frags = [];
  while (queue.length) {
    const p = queue.shift();
    if (seen.has(p)) continue;
    const res = await fetch(baseUrl + p, { redirect: 'manual' });
    if (res.status !== 200) { broken.push(`${p} -> ${res.status} (from ${from.get(p)})`); seen.set(p, null); continue; }
    if (!/text\/html/.test(res.headers.get('content-type') || '')) { seen.set(p, null); continue; }
    const html = (await res.text()).replace(/<!--[\s\S]*?-->/g, '');
    seen.set(p, { ids: new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])) });
    for (const m of html.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/gi)) {
      let h = decodeEntities(m[1]).trim();
      if (!h || /^(mailto:|tel:|javascript:|data:)/i.test(h)) continue;
      if (/^https?:\/\//i.test(h)) { const u = new URL(h); if (u.host !== 'sayedasif.com') continue; h = u.pathname + u.hash; }
      const u = new URL(h, 'http://x' + p);
      const target = u.pathname;
      if (u.hash.length > 1) frags.push({ from: p, target, id: decodeURIComponent(u.hash.slice(1)) });
      if (!seen.has(target) && !from.has(target)) { from.set(target, p); queue.push(target); }
    }
  }
  r.expect(broken.length === 0, `crawl from /: ${seen.size} internal URLs reached by <a> links, all answer 200 with no redirect`, broken.slice(0, 4).join(' | ') || `${seen.size} URLs`);
  const badFrag = frags.filter((f) => seen.get(f.target) && !seen.get(f.target).ids.has(f.id)).map((f) => `${f.from} -> ${f.target}#${f.id}`);
  r.expect(badFrag.length === 0, `crawl: all ${frags.length} #fragment links point at an id on their target page`, [...new Set(badFrag)].slice(0, 4).join(' | ') || `${frags.length} fragments`);
  const orphans = pages.filter((p) => !seen.has(p.url)).map((p) => p.url);
  r.expect(orphans.length === 0, 'crawl: every indexable page is reachable from the homepage by links (no orphans)', orphans.slice(0, 4).join(', ') || `${pages.length} pages`);

  return [r.finish()];
}

module.exports = { ids: [22], run };
