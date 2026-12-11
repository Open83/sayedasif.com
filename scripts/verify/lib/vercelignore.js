'use strict';
/*
 * .vercelignore uses gitignore syntax, and the rules that matter here are the ones a prefix match gets wrong:
 *   "video/"   no slash except the trailing one -> matches a directory named video AT ANY DEPTH (assets/video/ too)
 *   "/video/"  anchored with a leading slash     -> only the one at the root
 *   "a/b"      a slash in the middle             -> anchored to the root as well
 *   "*.log", "auth-failure-attempt-*", "!keep"   globs and negation; the last matching line wins
 *   a file inside an excluded directory is excluded, whatever a later line says
 * No dependencies. scripts/verify/selftest-vercelignore.js cross-checks this against git's own matcher.
 */
function globToRegex(g) {
  let out = '';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*') {
      if (g[i + 1] === '*') {
        const prev = i === 0 ? '/' : g[i - 1];
        const next = g[i + 2];
        if (prev === '/' && next === '/') { out += '(?:.*/)?'; i += 2; continue; } // "a/**/b": zero or more directories
        if (prev === '/' && next === undefined) { out += '.*'; i += 1; continue; } // "a/**": everything below
        out += '[^/]*'; i += 1; continue; // "a**b" is an ordinary star
      }
      out += '[^/]*';
    } else if (c === '?') out += '[^/]';
    else if (c === '[') {
      const j = g.indexOf(']', i + 2);
      if (j === -1) out += '\\[';
      else { out += '[' + g.slice(i + 1, j).replace(/^!/, '^').replace(/\\/g, '\\\\') + ']'; i = j; }
    } else if (c === '\\' && i + 1 < g.length) { out += g[i + 1].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); i++; }
    else out += c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  }
  return out;
}

function compile(lines) {
  const rules = [];
  for (let raw of lines) {
    let l = raw.replace(/\r$/, '').replace(/(?<!\\)\s+$/, '');
    if (!l || l.startsWith('#')) continue;
    let negate = false;
    if (l.startsWith('!')) { negate = true; l = l.slice(1); } else if (l.startsWith('\\!') || l.startsWith('\\#')) l = l.slice(1);
    let dirOnly = false;
    if (l.endsWith('/')) { dirOnly = true; l = l.slice(0, -1); }
    if (!l) continue;
    const anchored = l.includes('/');
    l = l.replace(/^\//, '');
    const re = new RegExp('^' + (anchored ? '' : '(?:.*/)?') + globToRegex(l) + '$');
    rules.push({ re, negate, dirOnly });
  }
  const verdict = (p, isDir) => { // last matching line wins; null when nothing matches
    let v = null;
    for (const r of rules) if ((!r.dirOnly || isDir) && r.re.test(p)) v = !r.negate;
    return v;
  };
  /** true when Vercel leaves this FILE out: it, or any directory above it, is matched. */
  return (file) => {
    const parts = file.replace(/\\/g, '/').replace(/^\.?\//, '').split('/');
    for (let i = 1; i < parts.length; i++) if (verdict(parts.slice(0, i).join('/'), true) === true) return true;
    return verdict(parts.join('/'), false) === true;
  };
}

const fs = require('fs');
const path = require('path');
/** Always left out of what the verify server and deployedFiles() treat as the site, on top of .vercelignore. */
const ALWAYS = ['.git/', 'node_modules/', '/.gitignore', '/.vercelignore', '/vercel.json', '/design-exploration/', '/.backup_before_global_update/'];

/** (relativePath) => true when that file is not part of the deployment. */
function forRoot(root, { honour = true } = {}) {
  const file = path.join(root, '.vercelignore');
  const lines = honour && fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n') : [];
  return compile([...lines, ...ALWAYS]);
}

module.exports = { compile, forRoot, ALWAYS };
