'use strict';
// Cross-checks lib/vercelignore.js against git's own gitignore matcher (case-sensitive, as Vercel's Linux builders are): same verdict for every file in this repository
// and for a set of synthetic paths. Run: node selftest-vercelignore.js
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { compile } = require('./lib/vercelignore');
const repo = path.resolve(__dirname, '..', '..');

const files = execFileSync('git', ['-c', 'core.ignorecase=false', 'ls-files', '--cached', '--others'], { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean);
const synthetic = ['video/a.mp4', 'assets/video/intro.mp4', 'x/video/y/z.txt', 'videos/a.txt', 'myvideo/a.txt', 'API/a.txt', 'x/API/a.txt', 'scripts/a.js', 'assets/scripts/a.js',
  'a/b/c.txt', 'logs/x.log', 'x.log', 'keep.log', 'a/node_modules/m.js', 'docs/.env', '.env.local', 'auth-failure-attempt-1/x', 'Razorpay Payment Gateway x/a'];
const all = [...new Set([...files, ...synthetic])];

const sets = {
  'repo .vercelignore': fs.readFileSync(path.join(repo, '.vercelignore'), 'utf8').split(/\r?\n/),
  'unanchored dir': ['video/', 'API/'],
  'anchored dir': ['/video/', '/API/'],
  'middle slash': ['assets/video', 'a/b/'],
  'globs': ['*.log', '!keep.log', 'auth-failure-attempt-*', '**/z.txt', 'a/**/c.txt', 'x?.log', '/Razorpay Payment Gateway*/'],
  'file vs dir': ['scripts', 'docs/'],
};
let bad = 0;
for (const [name, lines] of Object.entries(sets)) {
  const tmp = path.join(os.tmpdir(), `vi-selftest-${process.pid}.txt`);
  fs.writeFileSync(tmp, lines.map((l) => l.replace(/\r$/, '')).join('\n') + '\n');
  const git = new Set(execFileSync('git', ['-c', 'core.ignorecase=false', 'ls-files', '--cached', '--others', '-i', `--exclude-from=${tmp}`], { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(Boolean));
  fs.rmSync(tmp, { force: true });
  const mine = compile(lines);
  // git only judges paths that exist in the repo; judge the synthetic ones by the same rules on the real list plus a scratch repo
  const diff = files.filter((f) => mine(f) !== git.has(f));
  console.log(`${diff.length ? 'FAIL' : 'ok  '}  ${name}: ${files.length} repo files, ${[...git].length} ignored by git${diff.length ? ' DIFFERENT: ' + diff.slice(0, 5).join(', ') : ''}`);
  bad += diff.length;
}
// synthetic paths: ask git in a scratch repo that really contains them
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'vi-scratch-'));
execFileSync('git', ['init', '-q'], { cwd: scratch });
for (const f of synthetic) { fs.mkdirSync(path.dirname(path.join(scratch, f)), { recursive: true }); fs.writeFileSync(path.join(scratch, f), 'x'); }
for (const [name, lines] of Object.entries(sets)) {
  const tmp = path.join(scratch, '..', `vi-s-${process.pid}.txt`);
  fs.writeFileSync(tmp, lines.join('\n').replace(/\r/g, '') + '\n');
  const git = new Set(execFileSync('git', ['-c', 'core.ignorecase=false', 'ls-files', '--others', '-i', `--exclude-from=${tmp}`], { cwd: scratch, encoding: 'utf8' }).split('\n').filter(Boolean));
  fs.rmSync(tmp, { force: true });
  const mine = compile(lines);
  const diff = synthetic.filter((f) => mine(f) !== git.has(f));
  console.log(`${diff.length ? 'FAIL' : 'ok  '}  ${name} (synthetic paths): ${synthetic.length} paths${diff.length ? ' DIFFERENT: ' + diff.join(', ') : ''}`);
  bad += diff.length;
}
fs.rmSync(scratch, { recursive: true, force: true });
console.log(bad ? `\n${bad} difference(s)` : '\nlib/vercelignore.js agrees with git on every case');
process.exit(bad ? 1 : 0);
