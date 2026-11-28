// Checks the item pool and 10,000 draws. Run: node tools/check-items.mjs
import { readFileSync } from 'node:fs';

// items.js is a browser module with no package.json beside it, so load its text as a module.
const source = readFileSync(new URL('../site/assets/js/items.js', import.meta.url), 'utf8');
const { ITEMS, BINS, drawRound } = await import('data:text/javascript,' + encodeURIComponent(source));

let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; if (failures < 30) console.log('FAIL', msg); } };

check(!/^\s*import\s|\bimport\s*\(|^\s*export[^\n]*\sfrom\s+['"]/m.test(source), 'items.js must import nothing');

const binIds = BINS.map(b => b.id);
const BANNED = /leverage|seamless|empower|unlock|robust|actionable|data-driven|solutions|testament|landscape|delve|elevate/i;
check(ITEMS.length === 76, `expected 76 items, got ${ITEMS.length}`);
check(new Set(ITEMS.map(i => i.id)).size === ITEMS.length, 'ids are not unique');
check(new Set(ITEMS.map(i => i.name)).size === ITEMS.length, 'names are not unique');
for (const it of ITEMS) {
  check(binIds.includes(it.bin), `${it.id}: bad bin ${it.bin}`);
  check(['easy', 'tricky'].includes(it.level), `${it.id}: bad level`);
  check(!!it.family && !!it.model && !!it.name, `${it.id}: missing field`);
  check(it.why.endsWith('.'), `${it.id}: reason has no full stop`);
  check(!(it.why + it.name).includes('—'), `${it.id}: em dash`);
  check(!BANNED.test(it.why + ' ' + it.name), `${it.id}: banned word`);
}
const count = (list, f) => list.filter(f).length;
console.log('pool  ', binIds.map(b => `${b} ${count(ITEMS, i => i.bin === b)} (tricky off the guide ${count(ITEMS, i => i.bin === b && i.level === 'tricky' && !i.guide)})`).join(' | '));
console.log('guide items', count(ITEMS, i => i.guide));

check(drawRound.length === 0, 'drawRound must take no arguments');
const DRAWS = 10000;
const seen = { practice: new Map(), final: new Map() };
const triple = l => l.some((it, i) => i > 1 && it.bin === l[i - 1].bin && it.bin === l[i - 2].bin);
for (let n = 0; n < DRAWS; n++) {
  const { practice, final } = drawRound();
  check(practice.length === 8 && final.length === 10, `draw ${n}: sizes`);
  check(binIds.every(b => count(practice, i => i.bin === b) === 2), `draw ${n}: practice bins`);
  check(binIds.every(b => count(practice, i => i.bin === b && i.level === 'tricky') === 1), `draw ${n}: practice tricky per bin`);
  check([3, 2, 2, 3].every((v, k) => count(final, i => i.bin === binIds[k]) === v), `draw ${n}: final bins`);
  check(binIds.every(b => count(final, i => i.bin === b && i.level === 'tricky') === 1), `draw ${n}: final tricky per bin`);
  check(count(practice, i => i.level === 'tricky') === 4 && count(final, i => i.level === 'tricky') === 4, `draw ${n}: tricky totals`);
  const ids = new Set(practice.map(i => i.id));
  check(!final.some(i => ids.has(i.id)), `draw ${n}: final repeats practice`);
  check(!final.some(i => i.guide), `draw ${n}: guide item in final`);
  check(new Set([...practice, ...final].map(i => i.id)).size === 18, `draw ${n}: repeated item`);
  for (const l of [practice, final]) check(new Set(l.map(i => i.family)).size === l.length, `draw ${n}: family repeats`);
  check(!triple(practice) && !triple(final), `draw ${n}: three in a row from one bin`);
  practice.forEach(i => seen.practice.set(i.id, (seen.practice.get(i.id) || 0) + 1));
  final.forEach(i => seen.final.set(i.id, (seen.final.get(i.id) || 0) + 1));
}
console.log(`\nshare of ${DRAWS} draws in which each item appears (practice% / final%):`);
for (const b of binIds) {
  console.log(' ' + b);
  for (const it of ITEMS.filter(i => i.bin === b)) {
    const pc = m => ((m.get(it.id) || 0) / DRAWS * 100).toFixed(1).padStart(5);
    console.log(`   ${it.id.padEnd(16)} ${it.level.padEnd(6)} ${it.guide ? 'guide' : '     '} ${pc(seen.practice)} / ${pc(seen.final)}`);
  }
}
console.log(failures ? `\nFAIL: ${failures} problems` : `\nPASS: 76 items, ${DRAWS} draws valid`);
process.exit(failures ? 1 : 0);
