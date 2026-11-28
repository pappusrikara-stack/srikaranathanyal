// Checks the Pile Up heap maths and the level data.
//   node tools/check-pile.mjs
import { readFileSync } from 'node:fs';

// the modules import nothing and have no package.json beside them, so load their text as modules
const load = name => import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL(`../site/assets/js/${name}`, import.meta.url), 'utf8')));
const { layoutPile, settle, dropSlot } = await load('pile-layout.js');
const { LEVELS, DAILY, capFor, startPile, extraItem, mulberry32 } = await load('pile-levels.js');
const { ITEMS } = await load('items.js');

const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };
// pile areas: phone, short phone, laptop, short laptop, desktop
const AREAS = [[351, 430], [359, 330], [359, 560], [359, 440], [304, 400], [1180, 520], [1180, 340], [1180, 600], [744, 640]];

const sizes = {};
for (const [W, H] of AREAS) {
  for (let cap = 8; cap <= 34; cap++) {
    const L = layoutPile(W, H, cap);
    const tag = `${W}x${H} cap ${cap}`;
    check(L.slots.length >= cap, `${tag}: only ${L.slots.length} slots`);
    check(L.order.length === L.slots.length, `${tag}: fill order is short`);
    for (const s of L.slots) {
      check(s.x - L.S / 2 >= -0.5 && s.x + L.S / 2 <= W + 0.5, `${tag}: slot ${s.id} off the side`);
      check(s.y - L.S / 2 >= -0.5, `${tag}: slot ${s.id} off the top (${(s.y - L.S / 2).toFixed(1)})`);
      check(s.y + L.S / 2 <= L.floorY, `${tag}: slot ${s.id} below the floor`);
      check(s.row === 0 || s.down.length >= 1, `${tag}: slot ${s.id} has no support`);
    }
    // random removals and drops: after gravity nothing floats and the pile never passes the cap
    const rnd = mulberry32(cap * 1000 + W);
    const occ = new Map(L.order.slice(0, Math.max(1, cap - 8)).map(id => [id, id]));
    for (let step = 0; step < 200 && occ.size; step++) {
      if (rnd() < 0.4 && occ.size < cap) {
        const at = dropSlot(L, occ);
        check(at >= 0, `${tag}: nowhere to drop`);
        if (at >= 0) occ.set(at, at);
      } else {
        occ.delete([...occ.keys()][Math.floor(rnd() * occ.size)]);
      }
      settle(L, occ);
      for (const id of occ.keys()) {
        const s = L.slots[id];
        check(s.row === 0 || s.down.some(d => occ.has(d)), `${tag}: slot ${id} floats`);
      }
    }
    if (cap === 16 || cap === 34) sizes[tag] = `S=${L.S} base=${L.n0} rows=${L.rows}`;
  }
}

const spread = {};
for (const level of [...LEVELS, DAILY]) {
  for (let seed = 1; seed <= 500; seed++) {
    const rnd = mulberry32(seed);
    const { start, pool } = startPile(level, ITEMS, rnd);
    check(start.length === level.start, `level ${level.n}: ${start.length} items, wanted ${level.start}`);
    check(new Set(start.map(i => i.id)).size === start.length, `level ${level.n}: repeated item`);
    const tricky = start.filter(i => i.level === 'tricky').length;
    const want = Math.round(level.start * level.tricky);
    // a themed pool can run short of one kind, so the share is as close as that pool allows
    const inPool = kind => pool.filter(i => i.level === kind).length;
    const most = Math.min(inPool('tricky'), level.start), least = Math.max(0, level.start - inPool('easy'));
    check(pool.length >= level.start, `level ${level.n}: pool of ${pool.length} is smaller than the pile`);
    check(tricky === Math.min(most, Math.max(least, want)), `level ${level.n}: ${tricky} tricky, wanted ${want}, pool allows ${least} to ${most} (seed ${seed})`);
    spread[level.n] = spread[level.n] || new Set(); spread[level.n].add(tricky);
    if (level.n === 1) check(start.every(i => (i.bin === 'recycle' || i.bin === 'compost') && i.level === 'easy'), 'level 1: wrong pool');
    const on = new Set(start.map(i => i.id));
    while (on.size < capFor(level)) {
      const it = extraItem(pool, ITEMS, on, rnd);
      check(it && !on.has(it.id), `level ${level.n}: bad extra item`);
      if (!it) break;
      on.add(it.id);
    }
    if (failures.length > 20) break;
  }
}
const a = startPile(DAILY, ITEMS, mulberry32(20261128)).start.map(i => i.id).join();
check(a === startPile(DAILY, ITEMS, mulberry32(20261128)).start.map(i => i.id).join(), 'daily pile is not repeatable');

if (failures.length) { console.log('FAIL\n' + [...new Set(failures)].slice(0, 30).join('\n')); process.exit(1); }
console.log(Object.entries(sizes).map(([k, v]) => `${k.padEnd(18)} ${v}`).join('\n'));
console.log('tricky items per start pile, by level: ' + Object.entries(spread).map(([n, v]) => `${n}: ${[...v].sort((a, b) => a - b).join('/')}`).join('  '));
console.log(`PASS: ${AREAS.length} areas x caps 8 to 34, 500 draws for each of ${LEVELS.length} levels and the daily pile`);
