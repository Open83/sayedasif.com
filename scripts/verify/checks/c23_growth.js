'use strict';
/*
 * 23. Growth pass: booking link, prices, reply time, new services, CI badges, archived ERPNext, bug reports off Home, and the
 *     intro video (only once a version has been embedded).
 *
 *   A. Booking: every page that should have one has data-booking links to the URL in scripts/site-config.json, opening a new tab
 *      and saying so, with no Cal.com script or iframe loaded.
 *   B. Prices: the new prices are present and none of the old ones remain (the Invoice Ninja case study is excluded: its Rs 600 is a
 *      payment amount in a test). The reply time is 24 hours on working days.
 *   C. Home: no "External bug reports" section; the reports live on the case study, which Proof of Work links to as
 *      "Open-source bug reports". Hero stat is QA Lead. Meta descriptions have no test counts and stay under 160 characters.
 *   D. ERPNext is archived: said on Proof of Work, absent from Home and Services.
 *   E. CI badges on Home, Proof of Work and Services: markup always, and that the image actually loads (not with --skip-network).
 *   F. New services: pricing table, both form dropdowns, the count wording, and limitations folded into collapsed <details>.
 *   G. Privacy notice names Cal.com and the GitHub badges.
 *   H. Intro video, when embedded: controls, poster, preload none, no autoplay, captions track if narrated, files return 200.
 */
const fs = require('fs');
const path = require('path');
const { result } = require('../lib/report');
const { readText } = require('../lib/site');

const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'site-config.json'), 'utf8'));
const BOOKING = cfg.bookingUrl;

const BOOKING_PAGES = { '/': 2, '/services/': 3, '/contact/': 1, '/case-studies/website-accessibility-self-audit/': 1 };
const NEW_PRICES = ['₹800/hour', '$25/hour', '$400', '$1,200', '₹10,000', '$300', '₹18,000', '$500'];
const OLD_PRICES = [/₹\s?600\b/, /\$\s?15(?![\d,])\b/, /\$\s?250\b/, /\$\s?750\b/, /\b250 USD\b/, /\b750 USD\b/, /&#8377;600\b/];
const NEW_SERVICES = ['Cross-browser and mobile web testing', 'Accessibility check (WCAG 2.2 AA)', 'Website QA audit'];
const BADGES = { '/': 3, '/services/': 3, '/proof-of-work/': 3 }; // Razorpay, WooCommerce, RESTful Booker; Automation Exercise has no live badge (its CI is red when the public demo site is down)
const ARCHIVED = 'Archived: the public ERPNext demo this suite tested is no longer available, so the suite can no longer run.';

async function run(ctx) {
  const r = result(23, 'Growth pass: booking link, prices, reply time, new services, CI badges, archived ERPNext, bug reports off Home, intro video');
  const { baseUrl, browser, expected: ex } = ctx;
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const text = async (url) => { await page.goto(baseUrl + url, { waitUntil: 'load' }); return (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' '); };

  // ---------------------------------------------------------------- A. booking
  for (const [url, min] of Object.entries(BOOKING_PAGES)) {
    await page.goto(baseUrl + url, { waitUntil: 'load' });
    const links = await page.$$eval('a[data-booking]', (as) => as.map((a) => ({ href: a.getAttribute('href'), target: a.target, rel: a.rel, text: a.textContent.replace(/\s+/g, ' ').trim(), visible: !!(a.offsetWidth || a.offsetHeight) })));
    r.expect(links.length >= min, `${url}: at least ${min} booking link(s)`, `${links.length}`);
    const bad = links.filter((l) => l.href !== BOOKING || l.target !== '_blank' || !/\bnoopener\b/.test(l.rel) || !/opens in a new tab/.test(l.text) || !/Book a free 15-min scoping call/.test(l.text) || !l.visible);
    r.expect(bad.length === 0, `${url}: every booking link has the configured href, target=_blank, rel=noopener, the "(opens in a new tab)" text and is visible`, bad.length ? JSON.stringify(bad[0]) : BOOKING);
    const stray = await page.$$eval('a[href*="cal.com"]:not([data-booking])', (as) => as.length);
    const embed = await page.$$eval('script[src*="cal.com"], iframe[src*="cal.com"], [data-cal-link], [data-cal-namespace]', (e) => e.length);
    r.expect(stray === 0 && embed === 0, `${url}: no cal.com link outside the single source, and no Cal.com embed script or iframe`, `${stray} stray, ${embed} embed`);
  }
  const cs = await text('/services/');
  r.expect(/Prefer a call\?/i.test(cs), 'Services: the enquiry section offers the call as an alternative to the form', 'Prefer a call?');
  const pricing = await page.$$eval('.pricing a[data-booking]', (e) => e.length);
  const hero = await page.$$eval('.svc-hero a[data-booking]', (e) => e.length);
  r.expect(pricing === 1 && hero === 1, 'Services: one booking button in the hero and one in the Pricing block', `hero ${hero}, pricing ${pricing}`);
  const homeCards = await (async () => { await page.goto(baseUrl + '/', { waitUntil: 'load' }); return page.evaluate(() => ({ need: !!document.querySelector('.hero-path-secondary a[data-booking]'), talk: !!document.querySelector('#contact a[data-booking]') })); })();
  r.expect(homeCards.need && homeCards.talk, 'Home: booking button in the "Need QA on a project?" card and in "Let’s Talk"', JSON.stringify(homeCards));
  await page.goto(baseUrl + '/contact/', { waitUntil: 'load' });
  r.expect(await page.$$eval('.contact-channels a[data-booking]', (e) => e.length) === 1, 'Contact: the booking button is in the Contact Info block', 'present');

  // ---------------------------------------------------------------- B. prices and reply time
  r.expect(NEW_PRICES.every((p) => cs.includes(p)), 'Services shows every new price', NEW_PRICES.filter((p) => !cs.includes(p)).join(', ') || NEW_PRICES.join(' '));
  const oldHits = [];
  for (const p of ctx.pages) {
    if (p.url === '/case-studies/invoice-ninja-exploratory-testing/') continue;
    const raw = readText(p.file);
    for (const re of OLD_PRICES) if (re.test(raw)) oldHits.push(`${p.url} ${re}`);
  }
  r.expect(oldHits.length === 0, `no old price (₹600, $15, $250, $750) in the HTML, meta or JSON-LD of ${ctx.pages.length} pages`, oldHits.slice(0, 4).join(' | ') || 'none');
  r.expect(cs.includes('Typical reply within 24 hours on working days (IST)'), 'Services: reply time is "24 hours on working days (IST)"', 'present');
  const twoDays = ctx.pages.filter((p) => /2 working days/i.test(readText(p.file))).map((p) => p.url);
  r.expect(twoDays.length === 0, 'no page still says "2 working days"', twoDays.join(', ') || 'none');

  // ---------------------------------------------------------------- C. Home
  await page.goto(baseUrl + '/', { waitUntil: 'load' });
  const home = await page.evaluate(() => ({
    ext: document.querySelectorAll('.ext-reports').length,
    heading: /External bug reports/i.test(document.body.innerText),
    issueLinks: [...document.querySelectorAll('a[href*="invoiceninja/invoiceninja/issues"]')].length,
    stat: [...document.querySelectorAll('.stat-item')].map((s) => s.innerText.replace(/\s+/g, ' ').trim()),
    desc: [document.querySelector('meta[name=description]'), document.querySelector('meta[property="og:description"]'), document.querySelector('meta[name="twitter:description"]')].map((m) => m && m.content),
    results: document.querySelectorAll('.impact-result').length,
    line: /Each case study lists what the project does and does not prove\./.test(document.body.innerText),
    has136: /\b136\b/.test(document.body.innerText),
  }));
  r.expect(home.ext === 0 && !home.heading && home.issueLinks === 0, 'Home: the "External bug reports" section and both Invoice Ninja issue links are gone', JSON.stringify({ sections: home.ext, heading: home.heading, links: home.issueLinks }));
  r.expect(home.stat.some((s) => /^QA Lead Current Role$/.test(s)) && !home.has136, 'Home: hero stat is "QA Lead, Current Role" and the 136 count is not on Home', home.stat.join(' | '));
  r.expect(home.desc.every((d) => d && d.length < 160 && !/\d+\s+(public\s+)?(test|project)/i.test(d) && /Mumbai/.test(d) && /Playwright/.test(d)), 'Home: meta, og and twitter descriptions are under 160 characters, name Mumbai and Playwright, and contain no test counts', home.desc.map((d) => d && d.length).join('/'));
  r.expect(home.results === 3, 'Home: one result line under each of the three employer projects', `${home.results}`);
  r.expect(home.line, 'Home: "Each case study lists what the project does and does not prove." is under the projects', home.line ? 'present' : 'missing');
  const rawHome = readText(ctx.pages.find((p) => p.url === '/').file);
  r.note(`TODO left for the owner on Home: ${(rawHome.match(/TODO\(owner\)/g) || []).length} employer result line(s) are qualitative because the real results were not supplied`);
  const pow = await text('/proof-of-work/');
  r.expect(await page.$$eval('a[href="/case-studies/invoice-ninja-exploratory-testing/"]', (a) => a.some((x) => /Open-source bug reports/.test(x.textContent))), 'Proof of Work: an "Open-source bug reports" entry links to the Invoice Ninja case study', 'present');
  const inv = await text('/case-studies/invoice-ninja-exploratory-testing/');
  r.expect(/#13547/.test(inv) && /#13556/.test(inv) && /What I learned/.test(inv), 'the case study keeps both reports (#13547, #13556) and its lessons', 'present');

  // ---------------------------------------------------------------- D. ERPNext archived
  r.expect(pow.includes(ARCHIVED), 'Proof of Work: ERPNext is marked Archived with the agreed sentence', 'present');
  const home2 = await text('/');
  r.expect(!/ERPNext/i.test(home2) && !/ERPNext/i.test(cs), 'ERPNext is not mentioned on Home or Services', 'absent');
  r.expect(ex.projects.erpnext.total === 6 && /5\s+Public Projects/i.test(pow), 'counts stay accurate: ERPNext is still one of 5 public projects (6 tests)', '5 / 6');

  // ---------------------------------------------------------------- E. CI badges
  for (const [url, n] of Object.entries(BADGES)) {
    await page.goto(baseUrl + url, { waitUntil: 'load' });
    const imgs = await page.$$eval('.ci-status img', (is) => is.map((i) => ({ src: i.src, alt: i.alt, w: i.getAttribute('width'), h: i.getAttribute('height'), link: i.closest('a')?.href, lazy: i.loading })));
    const bad = imgs.filter((i) => !/^https:\/\/github\.com\/Open83\/[^/]+\/actions\/workflows\/[^/]+\/badge\.svg\?branch=\w+$/.test(i.src) || !i.alt || !i.w || !i.h || !i.link || !i.link.startsWith(i.src.split('/badge.svg')[0]));
    r.expect(imgs.length === n && bad.length === 0, `${url}: ${n} CI badges, each an Actions badge with alt text and size, linking to that repo's Actions page`, bad.length ? JSON.stringify(bad[0]) : `${imgs.length}`);
    r.expect(!imgs.some((i) => /ERPNext|automationexercise/i.test(i.src)), `${url}: ERPNext and Automation Exercise have no live badge`, 'none');
    if (url !== '/') {
      const hist = await page.$$eval('[data-ci-historical]', (es) => es.map((e) => e.textContent.trim()));
      r.expect(hist.length === 1 && /29 Aug/.test(hist[0]), `${url}: the only "historical result" text left is Automation Exercise's (29 Aug 2026)`, hist.join(' | ') || 'none');
    }
    if (!ctx.args.skipNetwork) {
      await page.$$eval('.ci-status img', (is) => is.forEach((i) => { i.loading = 'eager'; }));
      await page.waitForFunction(() => [...document.querySelectorAll('.ci-status img')].every((i) => i.complete), null, { timeout: 20000 }).catch(() => {});
      const loaded = await page.$$eval('.ci-status img', (is) => is.map((i) => ({ src: i.src.split('/actions')[0].split('/').pop(), ok: i.naturalWidth > 0 })));
      r.expect(loaded.every((l) => l.ok), `${url}: every CI badge image loads from GitHub`, loaded.map((l) => `${l.src}:${l.ok ? 'ok' : 'FAILED'}`).join(', '));
    }
  }
  // Employer work stays anonymous: generic titles, no sector hints, no numbers in the result lines.
  await page.goto(baseUrl + '/', { waitUntil: 'load' });
  const emp = await page.$$eval('#impact .impact-card', (cs) => cs.map((c) => ({ cat: c.querySelector('.featured-cat')?.textContent.trim(), title: c.querySelector('h3')?.textContent.trim(), text: c.textContent.replace(/\s+/g, ' '), result: c.querySelector('.impact-result')?.textContent.trim() })));
  r.expect(emp.length === 3 && emp.map((e) => e.title).join('|') === 'Payments platform|Business management platform|Logistics platform', 'Home employer titles are the three generic ones', emp.map((e) => e.title).join(' | '));
  r.expect(emp.every((e) => !/donat|non-?profit|multi-?currency|international|client|company/i.test(e.text)), 'Home employer cards carry no sector or company hints (donation, non-profit, multi-currency, international)', 'none');
  r.expect(emp.every((e) => e.result && !/\d/.test(e.result)), 'each employer Result line exists and contains no number', emp.map((e) => e.result).join(' | '));
  // The same anonymity on every page that talks about the job, in the raw DOM (meta tags and JSON-LD included).
  for (const u of ['/', '/about/', '/services/', '/api-testing/', '/resume/']) {
    await page.goto(baseUrl + u, { waitUntil: 'load' });
    const raw = await page.content();
    const hits = raw.match(/donat\w*|non-?\s?profit|multi-?\s?currency|Management\s*(&amp;|&)\s*CRM|Logistics Management|\b2 years\b|six (client|employer)|Employer QA Projects|Years of QA/gi);
    r.expect(!hits, `${u}: no donation / non-profit / multi-currency wording, no old employer titles, no project count, no "2 years"`, hits ? [...new Set(hits)].join(', ') : 'none');
  }
  // Stat figures are 8-character mono words ("Dec 2024", "Payments"): none may spill out of its cell on a phone.
  const vp0 = page.viewportSize();
  const spill = [];
  for (const [u, sel] of [['/', '.stats-grid .stat-item'], ['/resume/', '.sheet-stats li']]) {
    for (const w of [360, 390, 600, 768, 900, 1024, 1280]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(baseUrl + u, { waitUntil: 'load' });
      const over = await page.$$eval(sel, (cells) => cells.map((c) => { const v = c.querySelector('.stat-num, .stat-value'); const rg = document.createRange(); rg.selectNodeContents(v); return { t: v.textContent.trim(), d: Math.round(rg.getBoundingClientRect().right - c.getBoundingClientRect().right) }; }).filter((x) => x.d > 0));
      over.forEach((o) => spill.push(`${u} @${w}px "${o.t}" +${o.d}px`));
    }
  }
  if (vp0) await page.setViewportSize(vp0);
  r.expect(spill.length === 0, 'stat figures stay inside their cell from 360px to 1280px (Home and Resume)', spill.join(' | ') || 'none');
  // The sticky head of each Services proof section must never slide over its "does not prove" toggle while the page scrolls.
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(baseUrl + '/services/', { waitUntil: 'load' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  const nPairs = await page.$$eval('.proof-pair', (a) => a.length);
  const overlaps = [];
  for (let i = 0; i < nPairs; i++) {
    const box = await page.evaluate((i) => { const rc = document.querySelectorAll('.proof-pair')[i].getBoundingClientRect(); return { top: rc.top + scrollY, h: rc.height }; }, i);
    for (let y = box.top - 150; y < box.top + box.h; y += 60) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      const hit = await page.evaluate((i) => { const a = document.querySelectorAll('.proof-pair')[i]; const h = a.querySelector('.proof-pair-head').getBoundingClientRect(); const d = a.querySelector('.proof-limits').getBoundingClientRect(); return Math.min(h.right, d.right) - Math.max(h.left, d.left) > 0 && Math.min(h.bottom, d.bottom) - Math.max(h.top, d.top) > 1; }, i);
      if (hit) { overlaps.push(i + 1); break; }
    }
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  if (vp0) await page.setViewportSize(vp0);
  r.expect(nPairs === 7 && overlaps.length === 0, 'Services at 1280px: scrolling never lets a sticky proof head overlap its "does not prove" toggle (7 sections)', overlaps.length ? 'overlap in section ' + overlaps.join(',') : `${nPairs} sections, none`);
  if (ctx.args.skipNetwork) r.note('CI badge images were not fetched (--skip-network); run without it to prove they load');

  // ---------------------------------------------------------------- F. new services
  await page.goto(baseUrl + '/services/', { waitUntil: 'load' });
  const svc = await page.evaluate(() => ({
    options: [...document.querySelectorAll('#svc-service option')].map((o) => o.value),
    rows: [...document.querySelectorAll('.svc-row')].map((x) => x.id),
    index: [...document.querySelectorAll('.svc-index li')].map((l) => l.textContent.replace(/\s+/g, ' ').trim()),
    intro: document.querySelector('#services .section-intro')?.textContent.replace(/\s+/g, ' ').trim(),
    limitDt: [...document.querySelectorAll('dt')].filter((d) => d.textContent.trim() === 'Limitations').length,
    details: [...document.querySelectorAll('details.proof-limits')].map((d) => ({ open: d.open, title: d.querySelector('summary').textContent.trim() })),
    pricing: [...document.querySelectorAll('.pricing tbody tr th')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()),
  }));
  r.expect(NEW_SERVICES.every((s) => svc.options.includes(s)), 'Services enquiry dropdown lists the three new services', svc.options.join(' | '));
  await page.goto(baseUrl + '/contact/', { waitUntil: 'load' });
  const subj = await page.$$eval('#subject option', (o) => o.map((x) => x.value));
  r.expect(NEW_SERVICES.every((s) => subj.includes(s)), 'Contact subject dropdown lists the three new services', subj.join(' | '));
  r.expect(['svc-crossbrowser', 'svc-a11y', 'svc-audit'].every((id) => svc.rows.includes(id)) && svc.index.length === 8, 'Services: rows 06, 07 and the audit exist and are in the service index', `${svc.rows.length} rows, ${svc.index.length} index entries`);
  r.expect(/Seven focused services/.test(svc.intro || ''), 'Services: "Five focused services" now reads "Seven focused services"', svc.intro?.slice(0, 80));
  r.expect(NEW_SERVICES.every((s) => svc.pricing.some((p) => p.includes(s.replace('and', '&')) || p.includes(s) || p.includes(s.replace(' and ', ' & ')))), 'pricing table has a row for each new service', svc.pricing.join(' | '));
  r.expect(svc.limitDt === 0 && svc.details.length >= 5 && svc.details.every((d) => !d.open && d.title === 'What this project does not prove'), 'Services: each project’s limits sit in a collapsed "What this project does not prove" <details>', `${svc.details.length} details, ${svc.limitDt} old "Limitations" rows`);
  r.expect(!/cannot fail/i.test(cs), 'Services no longer carries the "cannot fail" caveat', 'absent');
  await page.goto(baseUrl + '/services/', { waitUntil: 'load' }); // the page is on /contact/ after the dropdown check
  const proofIds = await page.$$eval('.proof-pair', (a) => a.map((x) => x.id));
  r.expect(['proof-crossbrowser', 'proof-a11y'].every((id) => proofIds.includes(id)), 'each new service links to a proof block on the page', proofIds.join(', '));

  // ---------------------------------------------------------------- G. privacy
  const priv = await text('/privacy/');
  r.expect(/Cal\.com/.test(priv) && /booking/i.test(priv) && /status badges/i.test(priv), 'Privacy notice names Cal.com (receives what you enter) and the GitHub badge images', 'present');

  // ---------------------------------------------------------------- H. video (only once embedded)
  const videoDir = path.join(ctx.root, 'assets', 'video');
  const hasVideo = fs.existsSync(path.join(videoDir, 'intro.mp4'));
  if (!hasVideo) {
    r.note('Intro video: not embedded yet (no assets/video/intro.mp4), so the video checks were not run. They run as soon as a version is chosen and embedded.');
  } else {
    for (const url of ['/', '/services/']) {
      await page.goto(baseUrl + url, { waitUntil: 'load' });
      const v = await page.evaluate(() => {
        const e = document.querySelector('video');
        if (!e) return null;
        const r = e.getBoundingClientRect();
        return { controls: e.controls, poster: e.getAttribute('poster'), preload: e.getAttribute('preload'), autoplay: e.autoplay || e.hasAttribute('autoplay'), playsinline: e.hasAttribute('playsinline'), muted: e.muted,
          src: e.currentSrc || e.querySelector('source')?.src || e.getAttribute('src'), tracks: [...e.querySelectorAll('track')].map((t) => ({ kind: t.kind, srclang: t.srclang, label: t.label, def: t.default, src: t.getAttribute('src') })),
          ratio: Math.round((r.width / r.height) * 100) / 100, transcript: !!e.closest('section')?.querySelector('details'),
          ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).filter((t) => /VideoObject/.test(t)) };
      });
      if (!v) { r.fail(`${url}: a <video> is embedded`, 'none'); continue; }
      r.expect(v.controls && v.preload === 'none' && v.playsinline && !v.autoplay && !!v.poster, `${url}: <video> has controls, preload=none, playsinline, a poster, and no autoplay`, JSON.stringify({ controls: v.controls, preload: v.preload, autoplay: v.autoplay, poster: v.poster }));
      r.expect(Math.abs(v.ratio - 16 / 9) < 0.02, `${url}: 16:9 space is reserved (${v.ratio})`, `${v.ratio}`);
      r.expect(v.transcript, `${url}: a collapsible transcript sits with the video`, 'details present');
      const narrated = fs.existsSync(path.join(videoDir, 'intro.en.vtt'));
      r.expect(narrated ? v.tracks.some((t) => t.kind === 'captions' && t.srclang === 'en' && t.label === 'English' && t.def) : v.tracks.length === 0, `${url}: ${narrated ? 'captions track (English, default) present for the narrated version' : 'no track needed: the captions-only version has no audio'}`, JSON.stringify(v.tracks));
      let ld; try { ld = JSON.parse(v.ld[0]); } catch { ld = null; }
      const need = ['name', 'description', 'thumbnailUrl', 'uploadDate', 'contentUrl', 'duration'];
      r.expect(!!ld && need.every((k) => ld[k]), `${url}: VideoObject JSON-LD has ${need.join(', ')}`, ld ? Object.keys(ld).join(',') : 'missing');
      const urls = [v.poster, v.src, ...v.tracks.map((t) => t.src)].filter(Boolean).map((u) => new URL(u, baseUrl + url).pathname);
      for (const u of [...new Set(urls)]) { const res = await page.request.get(baseUrl + u); r.expect(res.status() === 200, `${url}: ${u} returns 200`, `${res.status()}`); }
    }
  }

  await page.close();
  return [r.finish()];
}

module.exports = { ids: [23], run };
