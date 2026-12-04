#!/usr/bin/env node
/*
 * Writes the external bug reports (scripts/external-reports/reports.json) into every page and resume source that shows
 * them, so a status is changed in ONE place.
 *
 *   node scripts/external-reports/build.js           rewrite every marked block
 *   node scripts/external-reports/build.js --check   report files whose blocks differ from the data (exit 1), write nothing
 *
 * A file opts in with a pair of comments:
 *   <!-- ext:VARIANT --> ... <!-- /ext:VARIANT -->                        every report, in the VARIANT layout
 *   <!-- ext:VARIANT:REPORT-ID --> ... <!-- /ext:VARIANT:REPORT-ID -->    one report
 * Variants: home, proof-of-work, evidence, resume, resume-print, resume-ats, case-study.
 * Optional per report: "caseStudyAnchor" (section id the "Read the case study" links point to), "showOnResume": false
 * (leave the report out of the three resume variants). A summary may contain [words](https://...) links.
 * After changing a status, rebuild the resume PDFs (node scripts/build-resume-pdfs.js); check 15 fails on a stale PDF.
 * No dependencies. Not deployed (see .vercelignore).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, 'reports.json'), 'utf8'));
const SKIP = new Set(['.git', 'node_modules', 'scripts', 'drafts', 'design-exploration', '.backup_before_global_update', '.playwright-mcp']);
const MARK = /<!-- ext:([a-z0-9:-]+) -->[\s\S]*?<!-- \/ext:\1 -->/g;

// ---------------------------------------------------------------------------------------------- validation
function validate() {
  const errs = [];
  const ids = new Set();
  for (const r of DATA.reports) {
    const where = `report ${r.id || '(no id)'}`;
    for (const k of ['id', 'project', 'issueUrl', 'title', 'summary', 'dateReported', 'status', 'versionTested', 'caseStudy']) {
      if (!r[k]) errs.push(`${where}: missing "${k}"`);
    }
    if (ids.has(r.id)) errs.push(`${where}: duplicate id`);
    ids.add(r.id);
    if (!DATA.statuses[r.status]) errs.push(`${where}: status "${r.status}" is not one of ${Object.keys(DATA.statuses).join(', ')}`);
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+$/.test(r.issueUrl || '')) errs.push(`${where}: issueUrl is not a GitHub issue URL`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.dateReported || '')) errs.push(`${where}: dateReported must be YYYY-MM-DD`);
    if (r.statusAsOf && !/^\d{4}-\d{2}-\d{2}$/.test(r.statusAsOf)) errs.push(`${where}: statusAsOf must be YYYY-MM-DD`);
    if (r.caseStudyAnchor && !/^[a-z0-9-]+$/.test(r.caseStudyAnchor)) errs.push(`${where}: caseStudyAnchor must be an id such as part-2 (no #)`);
    if (!/^\/case-studies\/[a-z0-9-]+\/$/.test(r.caseStudy || '')) errs.push(`${where}: caseStudy must look like /case-studies/<slug>/`);
    else if (!fs.existsSync(path.join(ROOT, r.caseStudy, 'index.html'))) errs.push(`${where}: ${r.caseStudy} has no index.html`);
  }
  return errs;
}

// ---------------------------------------------------------------------------------------------- helpers
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// display text: the site writes a typographic apostrophe
const typo = (s) => esc(s).replace(/'/g, '&rsquo;').replace(/&quot;([^&]*)&quot;/g, '&ldquo;$1&rdquo;');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (iso) => iso.split('-').map(Number);
const dShort = (iso) => { const [y, m, d] = parts(iso); return `${d} ${MONTHS[m - 1]} ${y}`; };
const dLong = (iso) => { const [y, m, d] = parts(iso); return `${d} ${FULL[m - 1]} ${y}`; };
const number = (r) => r.issueUrl.match(/(\d+)$/)[1];
const label = (r) => DATA.statuses[r.status].label;
const chip = (r) => `<span class="status ${DATA.statuses[r.status].chip}">${esc(label(r))}</span>`;
// "reported, awaiting triage": where a plain sentence is needed (resume)
const plain = (r) => (r.statusDetail ? `${label(r).toLowerCase()}, ${r.statusDetail}` : label(r));
const ext = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${text}<span class="sr-only"> (opens in a new tab)</span></a>`;
// summary text: [words](https://...) becomes an external link, everything else is escaped as display text
const rich = (s) => String(s).split(/(\[[^\]]+\]\(https:\/\/[^)\s]+\))/).map((p) => { const m = p.match(/^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/); return m ? ext(m[2], typo(m[1])) : typo(p); }).join('');
// where "Read the case study" points: the case study, or a section of it
const csHref = (r) => esc(r.caseStudy + (r.caseStudyAnchor ? `#${r.caseStudyAnchor}` : ''));
// the resume lists only the reports flagged for it ("showOnResume": false leaves one out)
const onResume = (reports) => reports.filter((r) => r.showOnResume !== false);

// ---------------------------------------------------------------------------------------------- layouts
const meta = (r) => `${chip(r)}${r.statusDetail ? ` <span>${esc(r.statusDetail)}</span>` : ''}<span>${esc(r.project)} ${esc(r.versionTested)}</span><span>Reported <time datetime="${r.dateReported}">${dShort(r.dateReported)}</time></span>`;

const statusCell = (r, asOf) => `${chip(r)}${r.statusDetail ? ` ${esc(r.statusDetail)}.` : ''}${r.statusNote ? ` ${typo(r.statusNote)}` : ''}${r.statusAsOf ? ` ${asOf} <time datetime="${r.statusAsOf}">${dLong(r.statusAsOf)}</time>.` : ''}`;

const resumeText = (r) => `External bug report: ${esc(r.project)} #${number(r)} (${esc(plain(r))}). ${esc(r.issueUrl.replace('https://', ''))}`;

const VARIANTS = {
  // homepage: a small ruled entry under the featured projects
  home: (reports) => `<ul class="ext-list">
${reports.map((r) => `                    <li class="ext-item">
                        <p class="ext-meta">${meta(r)}</p>
                        <p class="ext-title">${ext(r.issueUrl, `#${number(r)}: ${typo(r.title)}`)}</p>
                        <p class="ext-summary">${rich(r.summary)}</p>
                        <p class="ext-links"><a href="${csHref(r)}" class="arrow-link">Read the case study</a>${ext(r.issueUrl, 'Issue on GitHub')}</p>
                    </li>`).join('\n')}
                </ul>`,

  // Proof of Work: one short link per report
  'proof-of-work': (reports) => `<ul class="ext-list">
${reports.map((r) => `                    <li class="ext-item">
                        <p class="ext-title"><a href="${csHref(r)}">${typo(r.caseStudyTitle || r.project)}: issue #${number(r)}</a></p>
                        <p class="ext-meta">${meta(r)}</p>
                    </li>`).join('\n')}
                </ul>`,

  // Evidence Library: a report sheet
  evidence: (reports) => reports.map((r) => `<article class="report panel">
                    <h3 class="report-title">${typo(r.title)}</h3>

                    <dl class="meta-list report-meta">
                        <div><dt>Project</dt><dd>${esc(r.project)}${r.projectNote ? `, an ${esc(r.projectNote)}` : ''}. Version tested: ${esc(r.versionTested)}.</dd></div>
                        <div><dt>Issue</dt><dd>${ext(r.issueUrl, `#${number(r)} on GitHub`)}</dd></div>
                        <div><dt>Reported</dt><dd><time datetime="${r.dateReported}">${dLong(r.dateReported)}</time></dd></div>
                        <div><dt>Status</dt><dd>${statusCell(r, 'Status as of')}</dd></div>
                    </dl>

                    <div class="report-part">
                        <h3>Summary</h3>
                        <div class="report-body">
                            <p>${rich(r.summary)}</p>
                            <p><a href="${csHref(r)}" class="arrow-link">Read the case study</a></p>
                        </div>
                    </div>
                </article>`).join('\n'),

  // resume page: one line
  resume: (reports) => onResume(reports).map((r) => `<p class="rs-external">External bug report: ${ext(r.issueUrl, `${esc(r.project)} #${number(r)}`)} (${esc(plain(r))})</p>`).join('\n                    '),

  // resume PDF sources: plain text, so the PDFs carry the same words
  'resume-print': (reports) => onResume(reports).map((r) => `<div class="external-report">External bug report: <a href="${esc(r.issueUrl)}">${esc(r.project)} #${number(r)}</a> (${esc(plain(r))})</div>`).join('\n            '),
  'resume-ats': (reports) => onResume(reports).map((r) => `<div class="external-report">${resumeText(r)}</div>`).join('\n        '),

  // case study header: the facts a reader needs to judge the report
  'case-study': (reports) => reports.map((r) => `<dl class="meta-list">
                            <div><dt>Project</dt><dd>${esc(r.project)}, ${esc(r.projectNote)}. Version tested: ${esc(r.versionTested)}</dd></div>
                            <div><dt>Issue</dt><dd>${ext(r.issueUrl, `#${number(r)} on GitHub`)}</dd></div>
                            <div><dt>Reported</dt><dd><time datetime="${r.dateReported}">${dLong(r.dateReported)}</time></dd></div>
                            <div><dt>Status</dt><dd>${statusCell(r, 'As of')}</dd></div>
                        </dl>`).join('\n'),
};

// ---------------------------------------------------------------------------------------------- files
function pages(dir = ROOT, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory() && fs.existsSync(path.join(f, '.git'))) continue; // a local clone of a QA repo, not the site
    if (e.isDirectory()) pages(f, out); else if (e.name.endsWith('.html')) out.push(f);
  }
  return out;
}
// the resume sources live under scripts/ (skipped above: scripts/ holds tooling, not pages)
const SOURCES = ['resume-print.html', 'resume-ats.html'].map((n) => path.join(ROOT, 'scripts', 'resume-source', n));

const errs = validate();
if (errs.length) { console.error('ERROR: nothing was written.\n  ' + errs.join('\n  ')); process.exit(2); }

const byId = Object.fromEntries(DATA.reports.map((r) => [r.id, r]));
const check = process.argv.includes('--check');
let placements = 0, differs = 0, updated = 0;
const problems = [];

for (const file of [...pages(), ...SOURCES]) {
  const raw = fs.readFileSync(file, 'utf8');
  if (!raw.includes('<!-- ext:')) continue;
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const crlf = raw.includes('\r\n');
  const text = raw.replace(/\r\n/g, '\n');
  const next = text.replace(MARK, (m, name) => {
    const [variant, id] = name.split(':');
    const layout = VARIANTS[variant];
    if (!layout) { problems.push(`${rel}: unknown variant "${variant}"`); return m; }
    let list = DATA.reports;
    if (id) { if (!byId[id]) { problems.push(`${rel}: unknown report id "${id}"`); return m; } list = [byId[id]]; }
    placements++;
    return `<!-- ext:${name} -->${layout(list)}<!-- /ext:${name} -->`;
  });
  if (next !== text) {
    differs++;
    if (check) console.log('DIFFERS: ' + rel);
    else { fs.writeFileSync(file, crlf ? next.replace(/\n/g, '\r\n') : next); updated++; }
  }
}

if (problems.length) { console.error('ERROR:\n  ' + problems.join('\n  ')); process.exit(2); }
console.log(check ? `checked ${placements} external-report placements: ${differs} file(s) differ` : `external reports written: ${placements} placements, ${updated} file(s) updated`);
if (check && differs) process.exitCode = 1;
