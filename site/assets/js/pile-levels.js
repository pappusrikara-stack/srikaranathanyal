// Pile Up levels. Data only: this file imports nothing.
const ALL = null;
export const LEVELS = [
  { n: 1, name: 'First pile', start: 8, time: 60, tricky: 0, drop: 1, pool: { bins: ['recycle', 'compost'], level: 'easy' } },
  { n: 2, name: 'All four bins', start: 10, time: 60, tricky: 0, drop: 1, pool: { level: 'easy' } },
  { n: 3, name: 'Getting tricky', start: 12, time: 65, tricky: 0.25, drop: 1, pool: ALL },
  { n: 4, name: 'Paper or not', start: 12, time: 60, tricky: 0.5, drop: 1,
    pool: { families: ['paper', 'box', 'dirtyPaper', 'receipt', 'cup', 'tube', 'tube-mixed'], plus: 3 } },
  { n: 5, name: 'Bag day', start: 14, time: 65, tricky: 0.5, drop: 1,
    pool: { families: ['film', 'snackBag', 'pouch', 'wrap'], plus: 4 } },
  { n: 6, name: 'Kitchen floor', start: 16, time: 70, tricky: 0.4, drop: 1,
    pool: { bins: ['compost'], ids: ['gum', 'sponge', 'coffeePod', 'paperCup'], plus: 2 } },
  { n: 7, name: 'Gadget drawer', start: 16, time: 65, tricky: 0.5, drop: 2,
    pool: { families: ['battery', 'lithium', 'device', 'cord', 'bulb-mercury', 'bulb-old'], plus: 4 } },
  { n: 8, name: 'Lookalikes', start: 18, time: 75, tricky: 0.5, drop: 2,
    pool: { families: ['glass', 'brokenGlass', 'ceramic', 'bottle', 'jug', 'can', 'smallPlastic'], plus: 4 } },
  { n: 9, name: 'Big heap', start: 22, time: 90, tricky: 0.5, drop: 2, free: 15, pool: ALL },
  { n: 10, name: 'The mountain', start: 26, time: 100, tricky: 0.6, drop: 2, free: 12, pool: ALL }
];
export const DAILY = { n: 0, name: 'Daily pile', start: 20, time: 80, tricky: 0.5, drop: 1, pool: ALL };
export const capFor = level => Math.min(level.start + 8, 34);

// ---------------------------------------------------------------- picking items. `rnd` gives 0..1.
export function mix(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function poolFor(level, items, rnd) {
  const p = level.pool;
  if (!p) return [...items];
  if (p.families || p.ids || p.plus) {
    const core = items.filter(it => (p.families || []).includes(it.family) || (p.bins || []).includes(it.bin) || (p.ids || []).includes(it.id));
    const rest = mix(items.filter(it => !core.includes(it)), rnd).slice(0, p.plus || 0);
    return [...core, ...rest];
  }
  return items.filter(it => (!p.bins || p.bins.includes(it.bin)) && (!p.level || it.level === p.level));
}

// The start pile (distinct items, with the level's share of tricky ones) and the pool for later drops.
export function startPile(level, items, rnd) {
  const pool = poolFor(level, items, rnd);
  const want = Math.round(level.start * level.tricky);
  const shuffled = mix(pool, rnd);
  const out = shuffled.filter(it => it.level === 'tricky').slice(0, want);
  out.push(...shuffled.filter(it => it.level === 'easy').slice(0, level.start - out.length));
  for (const it of shuffled) { if (out.length >= level.start) break; if (!out.includes(it)) out.push(it); }
  for (const it of mix(items, rnd)) { if (out.length >= level.start) break; if (!out.includes(it)) out.push(it); }
  return { start: mix(out, rnd), pool };
}

// one more item that is not on the pile: from the level's pool if it can be
export function extraItem(pool, items, onPile, rnd) {
  const free = list => list.filter(it => !onPile.has(it.id));
  const from = free(pool).length ? free(pool) : free(items);
  return from[Math.floor(rnd() * from.length)];
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
