#!/usr/bin/env node
/*
 * Keeps every booking link on the site equal to bookingUrl in scripts/site-config.json.
 * A booking link is any <a ... data-booking ...> element. The page markup holds the URL (the site has no build step
 * and no inline JavaScript), this script is the one place that writes it, and `--check` fails when one differs.
 *
 *   node scripts/sync-booking.js            rewrite hrefs
 *   node scripts/sync-booking.js --check    report only; exit 1 on a mismatch
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const { bookingUrl } = JSON.parse(fs.readFileSync(path.join(__dirname, 'site-config.json'), 'utf8'));
const check = process.argv.includes('--check');
const SKIP = new Set(['node_modules', '.git', 'scripts', 'drafts', 'video', 'design-exploration', '.playwright-mcp']);

function* htmlFiles(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* htmlFiles(p);
    else if (e.name.endsWith('.html')) yield p;
  }
}

let links = 0, changed = 0;
for (const f of htmlFiles(root)) {
  const raw = fs.readFileSync(f, 'utf8');
  const out = raw.replace(/<a\b[^>]*\bdata-booking\b[^>]*>/g, (tag) => {
    links++;
    const next = tag.replace(/\bhref="[^"]*"/, `href="${bookingUrl}"`);
    if (next !== tag) { changed++; console.log(`${check ? 'differs' : 'updated'}: ${path.relative(root, f)}`); }
    return next;
  });
  if (out !== raw && !check) fs.writeFileSync(f, out);
}
console.log(`${links} booking link(s) found; ${changed} ${check ? 'differ from' : 'rewritten to'} ${bookingUrl}`);
process.exit(check && changed ? 1 : 0);
