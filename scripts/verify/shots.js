#!/usr/bin/env node
'use strict';
/*
 * Screenshots of every section this change touched, at 1280 px and 390 px, light and dark, into an output folder, so they can be
 * looked at. Not a check: nothing is compared. Usage: node shots.js <outDir>
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const server = require('./lib/server');

const out = path.resolve(process.argv[2] || 'out/shots');
fs.mkdirSync(out, { recursive: true });

const TARGETS = [
  ['home-hero', '/', '#home'],
  ['home-stats', '/', '.stats-grid'],
  ['home-projects', '/', '#projects'],
  ['home-employer', '/', '#impact'],
  ['home-evidence', '/', '#evidence'],
  ['home-contact', '/', '#contact'],
  ['home-video', '/', '#walkthrough'],
  ['services-hero', '/services/', '.svc-hero'],
  ['services-pilot-row', '/services/', '#svc-pilot'],
  ['services-crossbrowser', '/services/', '#svc-crossbrowser'],
  ['services-a11y', '/services/', '#svc-a11y'],
  ['services-audit', '/services/', '#svc-audit'],
  ['services-pricing', '/services/', '#pricing'],
  ['services-proof-crossbrowser', '/services/', '#proof-crossbrowser'],
  ['services-proof-a11y', '/services/', '#proof-a11y'],
  ['services-starter', '/services/', '#pilot'],
  ['services-enquiry', '/services/', '#contact'],
  ['contact-info', '/contact/', '.contact-channels'],
  ['pow-erpnext', '/proof-of-work/', '#other-software'],
  ['pow-projects', '/proof-of-work/', '.project-grid'],
  ['case-study-header', '/case-studies/website-accessibility-self-audit/', '.cs-header'],
  ['case-study-summary', '/case-studies/website-accessibility-self-audit/', '#summary'],
  ['case-study-before', '/case-studies/website-accessibility-self-audit/', '#before'],
  ['privacy-third-party', '/privacy/', '#third-party'],
];

(async () => {
  const srv = await server.start({ root: path.resolve(__dirname, '..', '..') });
  const browser = await chromium.launch();
  for (const [scheme, w, h] of [['light', 1280, 900], ['dark', 1280, 900], ['light', 390, 844], ['dark', 390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error' && !/badge\.svg|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    let cur = null;
    for (const [name, url, sel] of TARGETS) {
      if (cur !== url) { await page.goto(srv.url + url, { waitUntil: 'load' }); await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' }); cur = url; }
      const el = page.locator(sel).first();
      if (!(await el.count())) { console.log(`skip ${name}: no ${sel}`); continue; }
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      await el.screenshot({ path: path.join(out, `${name}-${w}-${scheme}.png`) });
    }
    if (errors.length) console.log(`console errors at ${w} ${scheme}: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await browser.close();
  await srv.close();
  console.log('screenshots in ' + out);
})();
