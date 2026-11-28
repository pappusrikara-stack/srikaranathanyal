// Walks the imports of every page, static and dynamic, and asserts the experiment stays on sort.html.
//   node tools/check-imports.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const failures = [];
const rel = f => path.relative(site, f);

// comments are dropped first so a mention in prose is not read as an import
const strip = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');

function isWebAddress(name, file, src) {
  if (!/^\w+$/.test(name)) return false;
  const defines = text => new RegExp(`\\bconst\\s+${name}\\s*=\\s*['"]https://`).test(text);
  if (defines(src)) return true;
  const from = src.match(new RegExp(`import\\s*{[^}]*\\b${name}\\b[^}]*}\\s*from\\s*['"]([^'"]+)['"]`));
  return !!from && defines(strip(readFileSync(path.resolve(path.dirname(file), from[1]), 'utf8')));
}

function importsOf(file) {
  const src = strip(readFileSync(file, 'utf8'));
  const found = [];
  const add = spec => { if (spec.startsWith('.') || spec.startsWith('/')) found.push(path.resolve(path.dirname(file), spec)); };
  for (const m of src.matchAll(/\b(?:import|export)\b[^'"`;()]*?\bfrom\s*['"]([^'"]+)['"]/g)) add(m[1]);
  for (const m of src.matchAll(/\bimport\s*['"]([^'"]+)['"]/g)) add(m[1]);
  for (const m of src.matchAll(/\bimport\s*\(\s*([^)]*)\)/g)) {
    const lit = m[1].trim().match(/^['"]([^'"]+)['"]$/);
    if (lit) add(lit[1]);
    else {
      // a named constant is fine when it holds a web address (the SDK in experiment.js): it cannot reach a site module
      if (!isWebAddress(m[1].trim(), file, src)) failures.push(`${rel(file)}: dynamic import with a computed path, cannot be checked: import(${m[1]})`);
    }
  }
  return found;
}

function graph(entry) {
  const seen = new Set();
  (function walk(file) {
    if (seen.has(file)) return;
    seen.add(file);
    if (!existsSync(file)) { failures.push(`missing module ${rel(file)}`); return; }
    for (const next of importsOf(file)) walk(next);
  })(entry);
  return seen;
}

const experiment = path.join(site, 'assets/js/experiment.js');
const forbidden = ['experiment.js', 'config.js', 'game.js'].map(n => path.join(site, 'assets/js', n));
const pages = readdirSync(site).filter(f => f.endsWith('.html')).sort();

for (const page of pages) {
  const html = readFileSync(path.join(site, page), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*type="module"[^>]*\bsrc="([^"]+)"/g)].map(m => path.join(site, m[1]));
  if (!scripts.length) failures.push(`${page}: no module entry found`);
  const all = new Set();
  scripts.forEach(s => graph(s).forEach(f => all.add(f)));
  const reaches = all.has(experiment);
  console.log(`${page.padEnd(14)} ${String(all.size).padStart(2)} modules  experiment.js: ${reaches ? 'yes' : 'no'}   links.js: ${all.has(path.join(site, 'assets/js/links.js')) ? 'yes' : 'NO'}`);
  if (!all.has(path.join(site, 'assets/js/links.js'))) failures.push(`${page}: does not import links.js`);
  if (page === 'sort.html') { if (!reaches) failures.push('sort.html: should reach experiment.js and does not'); }
  else for (const f of forbidden) if (all.has(f)) failures.push(`${page}: reaches ${rel(f)}`);

  // every local page link must point at a file that exists, and the removed anchors must be gone
  for (const m of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const href = m[1];
    if (/#(experiment|bins|game)\b/.test(href)) failures.push(`${page}: links to removed section ${href}`);
    if (/^(https?:|mailto:|data:|#)/.test(href)) continue;
    if (!existsSync(path.join(site, href.split(/[?#]/)[0]))) failures.push(`${page}: dead link ${href}`);
  }
}

if (failures.length) { console.log('FAIL\n' + failures.join('\n')); process.exit(1); }
console.log(`PASS: ${pages.length} pages, experiment.js reachable only from sort.html, no dead links`);
