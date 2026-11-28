// Slot maths for the Pile Up heap. Pure numbers, imports nothing, checked by tools/check-pile.mjs.
const MAX_S = 150, MIN_S = 48;

// deterministic jitter per slot, never random per frame
function seeded(r, c, k) {
  const v = Math.sin((r + 1) * 127.1 + (c + 1) * 311.7 + k * 74.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;      // -1 .. 1
}

// How wide the bottom row should be: the narrowest pyramid with some room to spare, so it looks like a heap.
function baseFor(cap) {
  let n = 3;
  const room = k => { let s = 0; for (let r = 0; r < Math.ceil(k * 0.75); r++) s += k - r; return s; };
  while (room(n) < cap + 2) n++;
  return n;
}

// Two shapes. Wide areas get a pyramid. Tall areas (phones) get a brick stack, rows of n and n - 1,
// so the items can be much bigger. Either way the fill order below makes it a mound.
export function layoutPile(W, H, cap, { S: fixed = 0 } = {}) {
  const tall = W < 600 && H > W * 0.8;
  const kx = tall ? 0.7 : 0.74, ky = tall ? 0.58 : 0.56;
  const top = fixed || (tall ? 106 : MAX_S);
  const widthOf = (n0, r) => (tall ? n0 - (r % 2) : n0 - r);
  const rowsFor = n0 => {
    let have = 0, r = 0;
    while (have < cap && widthOf(n0, r) > 0 && r < 24) { have += widthOf(n0, r); r++; }
    return have >= cap ? r : 0;
  };
  let S = 0, n0 = 0, rows = 0, dx = 0, dy = 0;
  for (let s = top; s >= MIN_S; s -= 2) {
    dx = kx * s; dy = ky * s;
    const fit = Math.floor((0.96 * W - (1 - kx) * s) / dx);
    const want = tall ? Math.min(4, fit) : baseFor(cap);
    for (let n = Math.max(2, Math.min(want, fit)); n <= fit; n++) {
      const need = rowsFor(n);
      if (need && need * dy + s * 0.62 <= H * 0.95) { S = s; n0 = n; rows = need; break; }
    }
    if (S || fixed) break;
  }
  if (!S) {                       // a very small area: take the smallest size and the widest base
    S = fixed || MIN_S; dx = kx * S; dy = ky * S;
    n0 = Math.max(3, Math.floor((0.96 * W - (1 - kx) * S) / dx));
    rows = rowsFor(n0) || n0;
  }

  const floorY = H - 0.04 * H;
  const slots = [], byRow = [];
  for (let r = 0; r < rows; r++) {
    const n = widthOf(n0, r);
    byRow[r] = [];
    for (let c = 0; c < n; c++) {
      const off = c - (n - 1) / 2;
      const slot = {
        id: slots.length, row: r, col: c, off,
        x: W / 2 + off * dx + seeded(r, c, 1) * 0.045 * S,
        y: floorY - S / 2 - 0.08 * S - r * dy + seeded(r, c, 2) * 0.035 * S,
        rot: seeded(r, c, 3) * 13,
        z: r * 100 + Math.round(50 - Math.abs(off) * 2),
        down: [], up: []
      };
      slots.push(slot); byRow[r].push(slot);
    }
  }
  for (const s of slots) {
    if (s.row === 0) continue;
    s.down = byRow[s.row - 1].filter(d => Math.abs(d.off - s.off) < 0.51).map(d => d.id);
    for (const d of s.down) slots[d].up.push(s.id);
  }

  // fill order: a mound. Always the cheapest slot whose supports are already filled.
  const cost = s => Math.abs(s.off) + s.row * (tall ? 0.62 : 0.8) + s.col * 0.001;
  const taken = new Set(), order = [];
  while (order.length < slots.length) {
    let best = null;
    for (const s of slots) {
      if (taken.has(s.id) || !s.down.every(d => taken.has(d))) continue;
      if (!best || cost(s) < cost(best)) best = s;
    }
    taken.add(best.id); order.push(best.id);
  }
  return { S, n0, rows, dx, dy, floorY, floorW: Math.min(W, n0 * dx + S * 0.7), slots, order };
}

// Gravity: a slot whose two supports are both empty drops into the one nearer the middle.
// `occ` is a Map of slot id to anything. Returns the moves in order as [from, to].
export function settle(layout, occ) {
  const moves = [];
  let moved = true;
  while (moved) {
    moved = false;
    for (const s of layout.slots) {                    // slots are listed bottom row first
      if (s.row === 0 || !occ.has(s.id) || s.down.some(d => occ.has(d))) continue;
      const to = [...s.down].sort((a, b) => Math.abs(layout.slots[a].off) - Math.abs(layout.slots[b].off))[0];
      occ.set(to, occ.get(s.id)); occ.delete(s.id);
      moves.push([s.id, to]);
      moved = true;
    }
  }
  return moves;
}

// where an extra item lands: the first free slot in fill order that rests on something
export function dropSlot(layout, occ) {
  for (const id of layout.order) {
    const s = layout.slots[id];
    if (!occ.has(id) && (s.row === 0 || s.down.some(d => occ.has(d)))) return id;
  }
  return -1;
}
