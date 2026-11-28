// Pile Up: clear the heap before the clock runs out. Every wrong bin drops more on the pile.
// It knows nothing about the sorting experiment.
import { carryLinks, withQuery } from './links.js';
import { ITEMS } from './items.js';
import { BIN_IDS, BIN_NAME, icon } from './arcade.js';
import { sfx } from './sfx.js';
import {
  reduced, enterPlay, exitPlay, overlay, createPause, pulse, shake, createFx, popText, starRow, stars, wipe, BIN_HEX, GOLD
} from './gameshell.js';
import { LEVELS, DAILY, capFor, startPile, extraItem, mix, mulberry32, poolFor } from './pile-levels.js';
import { layoutPile, settle, dropSlot } from './pile-layout.js';
import { loadPile, savePile, starsOf, totalStars, isOpen, currentLevel, today } from './pile-store.js';
import { warm, ready, pictureOf, topOf, unavailable } from './pile-thumbs.js';

const $ = (s, r = document) => r.querySelector(s);
const FLY_MS = 340, SINK_MS = 160, BACK_MS = 560, CARD_MS = 1800, CARD_GUARD = 350, FALL_MS = 420;

const mapEl = $('#pile-map');
const gs = $('#gs');
const stageEl = $('#stage');
const area = $('#area');
const layer = $('#pieces');
const floorEl = $('#floor');
const binsEl = $('#bins');
const handEl = $('#handcard');
const nameTag = $('#nametag');
const mistakeEl = $('#mistake');
const countEl = $('#count');
const live = $('#live');
const fx = createFx(gs);
const say = text => { live.textContent = ''; live.textContent = text; };

let G = null, runId = 0;

// ================================================================ the level map

const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="3" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';

function poolIds(level) {
  return poolFor(level, ITEMS, mulberry32(level.n + 1)).map(i => i.model);
}

function drawMap() {
  const data = loadPile();
  $('#star-total').textContent = String(totalStars(data));
  const cur = currentLevel(data, LEVELS.length);
  $('#nodes').innerHTML = LEVELS.map(l => {
    const open = isOpen(data, l.n), n = starsOf(data, l.n);
    const cls = ['node', open ? 'open' : 'locked', n ? 'done' : '', l.n === cur ? 'current' : ''].filter(Boolean).join(' ');
    return `<li style="--i:${l.n - 1}"><button type="button" class="${cls}" data-level="${l.n}" aria-label="Level ${l.n}, ${l.name}. ${open ? `${n} of 3 stars` : `Locked. Clear level ${l.n - 1} to open this.`}">
      <span class="disc">${open ? l.n : LOCK}</span>${starRow(n, 'mini')}<span class="nname">${l.name}</span></button></li>`;
  }).join('');
  const d = data.daily && data.daily.date === today() ? data.daily.best : null;
  $('#daily-best').textContent = d === null ? 'Not played today' : `Today's best: ${d}`;
  const next = LEVELS[cur - 1];
  $('#quick-play').innerHTML = `<span>Play level ${next.n}</span><small>${next.name}</small>`;
  $('#quick-play').dataset.level = String(next.n);
  placeNodes();
}

// five across and five back on wide screens, a two column zigzag on a phone
function placeNodes() {
  const board = $('#map-board');
  const W = board.clientWidth;
  if (!W) return;
  const phone = W < 640;
  const pts = LEVELS.map((l, i) => {
    if (phone) return [W * (i % 2 ? 0.74 : 0.26), 50 + i * 72];
    const row = Math.floor(i / 5), col = row ? 4 - (i % 5) : i % 5;
    return [W * (0.1 + col * 0.2), 62 + row * 168 + (col % 2 ? 26 : 0)];
  });
  const H = Math.max(...pts.map(p => p[1])) + 92;
  board.style.height = `${H}px`;
  [...$('#nodes').children].forEach((li, i) => { li.style.left = `${pts[i][0]}px`; li.style.top = `${pts[i][1]}px`; });
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    if (!phone && i === 5) d += ` C${ax + W * 0.12} ${ay} ${bx + W * 0.12} ${by} ${bx} ${by}`;
    else d += ` C${(ax + bx) / 2} ${ay} ${(ax + bx) / 2} ${by} ${bx} ${by}`;
  }
  const svg = $('#map-path');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<path class="under" d="${d}"/><path class="dots" d="${d}"/>`;
}

let card = null;
function closeCard() { if (card) { card.close(); card = null; } }

function levelCard(n) {
  const data = loadPile();
  const level = LEVELS[n - 1];
  if (!isOpen(data, n)) {
    const el = $('#lock-note');
    el.textContent = `Clear level ${n - 1} to open this.`;
    pulse(el, 'show', 2400);
    const b = $(`[data-level="${n}"]`, $('#nodes'));
    if (b) pulse(b, 'nope', 400);
    return;
  }
  const rec = data.levels[n];
  const twist = level.free ? `Every ${level.free} seconds, one more item falls in.` : level.drop > 1 ? `A wrong bin drops ${level.drop} more items.` : '';
  closeCard();
  warm(poolIds(level), { first: true });
  card = overlay(document.body, {
    cls: 'gov-level', label: `Level ${n}, ${level.name}`,
    html: `<p class="glabel">Level ${n}</p><h2 class="gtitle sm">${level.name}</h2>
      ${starRow(rec ? rec.stars : 0, 'big')}
      <ul class="gfacts"><li><b>${level.start}</b><span>items</span></li><li><b>${level.time}</b><span>seconds</span></li><li><b>${rec ? rec.best : 0}</b><span>best score</span></li></ul>
      ${twist ? `<p class="gtwist">${twist}</p>` : ''}
      <div class="gstack"><button type="button" class="gbtn primary" data-act="play">Play</button><button type="button" class="gbtn" data-act="back">Back</button></div>`
  });
  card.el.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b && e.target !== card.el) return;
    sfx.play('tap');
    if (b && b.dataset.act === 'play') { closeCard(); play(n); }
    else closeCard();
  });
  card.el.addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });
  card.focus();
}

function howTo(then) {
  let seen = false;
  try { seen = localStorage.getItem('tot_pile_seen') === '1'; } catch (e) {}
  if (seen) { then(); return; }
  const o = overlay(document.body, {
    cls: 'gov-how', label: 'How to play',
    html: `<h2 class="gtitle sm">How to play</h2>
      <ol class="ghow"><li>Tap an item, then tap its bin. Or drag it there.</li><li>Keys 1 to 4 send the item in your hand.</li><li>Wrong bin? One more item falls on the pile.</li></ol>
      <div class="gstack"><button type="button" class="gbtn primary" data-act="ok">Got it</button></div>`
  });
  o.el.querySelector('[data-act]').addEventListener('click', () => {
    sfx.play('tap');
    try { localStorage.setItem('tot_pile_seen', '1'); } catch (e) {}
    o.close(); then();
  });
  o.focus();
}

// ================================================================ the heap

function relayout() {
  const W = area.clientWidth, H = area.clientHeight;
  const L = layoutPile(W, H, G.cap);
  if (G.L && G.L.S === L.S && G.L.slots.length === L.slots.length && G.W === W && G.H === H) return;
  // a new shape: pieces keep their order and are stacked again
  const pieces = G.L ? G.L.order.filter(id => G.occ.has(id)).map(id => G.occ.get(id)) : [];
  G.L = L; G.W = W; G.H = H;
  if (pieces.length) {
    G.occ.clear();
    pieces.forEach(p => { const id = dropSlot(L, G.occ); G.occ.set(id, p); p.slot = id; place(p); });
  }
  // a heap that cannot fill a tall stage stands a little higher, so the screen stays balanced
  const room = H - (L.rows * L.dy + L.S * 0.62);
  area.style.translate = `-50% ${-Math.round(Math.max(0, Math.min(H * 0.14, room * 0.34)))}px`;
  floorEl.style.width = `${Math.min(W, L.floorW + L.S * 0.5)}px`;
  floorEl.style.height = `${Math.max(34, L.S * 0.34)}px`;
  floorEl.style.top = `${L.floorY - Math.max(34, L.S * 0.34) * 0.58}px`;
  moveTag();
}

function makePiece(item) {
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'piece'; el.tabIndex = -1;
  el.setAttribute('aria-label', item.name);
  el.setAttribute('aria-pressed', 'false');
  const url = pictureOf(item.model);
  el.innerHTML = `<i class="contact"></i><span class="lift">${url ? '<img alt="" draggable="false">' : `<span class="token">${item.name}</span>`}</span>`;
  if (url) el.querySelector('img').src = url;
  const p = { item, el, slot: -1, falling: false, goes: false };
  el.addEventListener('click', e => { if (e.detail === 0 && playable() && !p.falling) setHand(p, true); });
  layer.append(el);
  return p;
}

function place(p) {
  const s = G.L.slots[p.slot], S = G.L.S;
  p.el.style.width = p.el.style.height = `${S}px`;
  p.el.style.left = `${s.x - S / 2}px`;
  p.el.style.top = `${s.y - S / 2}px`;
  p.el.style.zIndex = String(s.z + (G.hand === p ? 1000 : 0));
  p.el.style.setProperty('--rot', `${s.rot.toFixed(1)}deg`);
  p.el.dataset.row = String(s.row);
}

function put(item, slot) {
  const p = makePiece(item);
  p.slot = slot;
  G.occ.set(slot, p);
  place(p);
  return p;
}

// gravity after an item leaves
function fallIntoPlace() {
  const from = new Map([...G.occ.values()].map(p => [p, G.L.slots[p.slot]]));
  const moves = settle(G.L, G.occ);
  if (!moves.length) return;
  for (const [id, p] of G.occ) {
    const was = from.get(p);
    if (was.id === id) continue;
    p.slot = id; place(p);
    const now = G.L.slots[id];
    if (!reduced()) {
      p.el.animate([
        { translate: `${was.x - now.x}px ${was.y - now.y}px`, easing: 'cubic-bezier(.5,0,1,.6)' },
        { translate: '0 0', offset: 0.66, easing: 'ease-out' },
        { translate: '0 -4px', offset: 0.83, easing: 'ease-in' },
        { translate: '0 0' }
      ], { duration: 270 });
    }
  }
  moveTag();
}

function topPiece() {
  let best = null, bs = null;
  for (const p of G.occ.values()) {
    if (p.falling) continue;
    const s = G.L.slots[p.slot];
    if (!best || s.row > bs.row || (s.row === bs.row && Math.abs(s.off) < Math.abs(bs.off))) { best = p; bs = s; }
  }
  return best;
}

function setHand(p, sound = false) {
  if (G.hand === p) { drawHand(); return; }
  const old = G.hand;
  G.hand = p;
  if (old && old.el.isConnected) {
    old.el.classList.remove('hand'); old.el.tabIndex = -1; old.el.setAttribute('aria-pressed', 'false');
    if (G.occ.get(old.slot) === old) place(old);
  }
  if (p) {
    const hadFocus = document.activeElement && document.activeElement.classList.contains('piece');
    p.el.classList.add('hand'); p.el.tabIndex = 0; p.el.setAttribute('aria-pressed', 'true');
    place(p);
    if (hadFocus) p.el.focus({ preventScroll: true });
    if (sound) { sfx.play('pick'); say(p.item.name); }
  }
  drawHand();
}

function drawHand() {
  const p = G && G.hand;
  handEl.classList.toggle('empty', !p);
  if (!p) { handEl.innerHTML = ''; nameTag.hidden = true; return; }
  handEl.innerHTML = `<span class="hname">${p.item.name}</span>${p.goes ? `<span class="goes" style="--bc:${BIN_HEX[p.item.bin]}">${icon(p.item.bin)}Goes in ${BIN_NAME[p.item.bin]}</span>` : ''}`;
  pulse(handEl, 'swap', 300);
  moveTag();
}

// the bobbing marker over the item in hand. It sits above the whole heap.
function moveTag() {
  const p = G && G.hand;
  if (!p || p.slot < 0 || !G.L) { nameTag.hidden = true; return; }
  const s = G.L.slots[p.slot];
  nameTag.hidden = false;
  nameTag.style.left = `${s.x}px`;
  // just above the top edge of this item's own picture, lifted as the item in hand is
  const S = G.L.S, top = (pictureOf(p.item.model) ? topOf(p.item.model) : 0.14) - 0.5;
  nameTag.style.top = `${s.y + top * S * 1.12 - 12}px`;
}

function moveHand(dx, dy) {
  const from = G.hand && G.L.slots[G.hand.slot];
  if (!from) { setHand(topPiece(), true); return; }
  let best = null, score = Infinity;
  for (const p of G.occ.values()) {
    if (p === G.hand || p.falling) continue;
    const s = G.L.slots[p.slot];
    const ax = s.x - from.x, ay = s.y - from.y;
    const along = ax * dx + ay * dy, across = Math.abs(ax * dy - ay * dx);
    if (along < 8) continue;
    const v = along + across * 2.2;
    if (v < score) { score = v; best = p; }
  }
  if (best) { setHand(best, true); if (document.activeElement && document.activeElement.classList.contains('piece')) best.el.focus({ preventScroll: true }); }
}

// ================================================================ clock and scheduling
// Everything the round waits on runs off this loop, so a pause really stops all of it.

function after(ms, fn) { G.tasks.push({ left: ms, fn }); }

let raf = 0, last = 0;
function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = last ? Math.min(250, Math.max(0, now - last)) : 0;      // a long gap (hidden tab) is never charged
  last = now;
  tick(dt);
}
function tick(dt) {
  const g = G;
  if (!g || pause.isOpen || document.hidden) return;
  const due = [];
  g.tasks = g.tasks.filter(t => { t.left -= dt; if (t.left > 0) return true; due.push(t); return false; });
  for (const t of due) { if (G !== g) return; t.fn(); }
  if (G !== g || g.state !== 'play' || g.mistake) return;
  g.left = Math.max(0, g.left - dt);
  if (g.level.free) {
    g.freeIn -= dt;
    if (g.freeIn <= 0) {
      g.freeIn = g.level.free * 1000;
      if (g.occ.size < g.cap) { dropOne('Free fall!'); say('One more item fell on the pile.'); }
    }
  }
  drawClock();
  if (g.left === 0) finish(false);
}

function drawClock() {
  const secs = Math.ceil(G.left / 1000);
  const frac = Math.max(0, G.left / (G.level.time * 1000));
  $('#timer-fill').style.transform = `scaleX(${reduced() ? Math.min(1, secs / G.level.time) : frac})`;
  if (secs === G.shownSecs) return;
  const before = G.shownSecs;
  G.shownSecs = secs;
  $('#clock').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const low = secs <= 10;
  $('#timer').classList.toggle('low', low);
  gs.classList.toggle('low-time', low && G.state === 'play');
  if (G.state !== 'play') return;
  if (low && secs > 0 && before !== null) { sfx.play('tick'); pulse($('#timer'), 'beat', 400); }
  for (const mark of [30, 10]) {
    if (secs <= mark && before > mark && !G.said.has(mark)) { G.said.add(mark); say(`${mark} seconds left.`); }
  }
}

function drawCounts(bump = false) {
  $('#left').textContent = String(G.occ.size);
  $('#score').textContent = String(G.score);
  const mult = multiplier(G.streak);
  const c = $('#combo');
  const show = mult >= 1.5;
  c.classList.toggle('off', !show);
  if (show) {
    c.textContent = `x${mult}`;
    c.classList.toggle('max', mult >= 3);
    if (bump) pulse(c, 'bump', 240);
  }
  $('#pile-meter').style.setProperty('--fill', String(Math.min(1, G.occ.size / G.cap)));
  $('#leftpill').classList.toggle('full', G.occ.size >= G.cap - 1);
}
const multiplier = streak => 1 + 0.25 * Math.max(0, Math.min(streak - 1, 8));

// ================================================================ sorting

const playable = () => !!G && G.state === 'play' && !G.mistake && !G.locked && !pause.isOpen;
const binEl = id => binsEl.querySelector(`[data-bin="${id}"]`);

function lid(id, open) {
  const b = binEl(id);
  b.holds = Math.max(0, (b.holds || 0) + (open ? 1 : -1));
  b.classList.toggle('open', b.holds > 0);
}

const rel = r => { const o = gs.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };

// the picture that flies: a copy of the item, in the screen's own layer
function flyer(p, from) {
  const el = document.createElement('span');
  el.className = 'flyer';
  el.innerHTML = p.el.querySelector('.lift').innerHTML;
  el.style.width = el.style.height = `${from.size}px`;
  el.style.left = `${from.x - from.size / 2}px`;
  el.style.top = `${from.y - from.size / 2}px`;
  gs.append(el);
  return el;
}

function arc(from, to, endScale, spin) {
  const peak = Math.max(from.size * 0.4, Math.min(from.y, to.y) - 120);
  const cy = 2 * peak - (from.y + to.y) / 2;
  const cx = (from.x + to.x) / 2;
  const frames = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, u = 1 - t;
    const x = u * u * from.x + 2 * u * t * cx + t * t * to.x;
    const y = u * u * from.y + 2 * u * t * cy + t * t * to.y;
    frames.push({ translate: `${x - from.x}px ${y - from.y}px`, scale: String(1 + (endScale - 1) * t), rotate: `${spin * t}deg` });
  }
  return frames;
}

function mouthOf(id) {
  const r = rel(binEl(id).querySelector('.gbin-body').getBoundingClientRect());
  return { x: r.x + r.w / 2, y: r.y, w: r.w };
}

function whereIs(p) {
  const s = G.L.slots[p.slot];
  const a = rel(area.getBoundingClientRect());
  return { x: a.x + s.x, y: a.y + s.y - 8, size: G.L.S * 1.12 };
}

function send(binId, from = null) {
  if (!playable()) return;
  const p = G.hand;
  if (!p || p.falling) return;
  const at = from || whereIs(p);
  if (p.item.bin === binId) right(p, binId, at);
  else wrong(p, binId, at);
}

function right(p, binId, from) {
  const g = G, id = runId;
  g.occ.delete(p.slot);
  g.streak++;
  g.best_streak = Math.max(g.best_streak, g.streak);
  const mult = multiplier(g.streak);
  const points = Math.round(100 * mult);
  g.score += points;
  g.sorted++;
  const combo = g.streak;
  setHand(null);
  const f = flyer(p, from);
  p.el.remove();
  const cleared = g.occ.size === 0;
  if (cleared) { g.state = 'ending'; gs.classList.remove('low-time'); }
  else { fallIntoPlace(); setHand(topPiece()); }
  drawCounts(true);
  say(cleared ? 'Right. Pile cleared!' : `Right. ${g.occ.size} left.`);

  lid(binId, true);
  sfx.play('whoosh');
  const landed = () => {
    if (id !== runId) return;
    const m = mouthOf(binId);
    const o = gs.getBoundingClientRect();
    fx.burst(o.left + m.x, o.top + m.y, [BIN_HEX[binId], GOLD, '#ffffff', BIN_HEX[binId]], 16);
    popText(gs, o.left + m.x, o.top + m.y - 26, `+${points}`, 'score');
    if (combo === 3 || combo === 5 || combo === 9) popText(gs, o.left + g.W / 2, o.top + gs.clientHeight * 0.3, combo === 9 ? 'On fire!' : combo === 5 ? 'Great run!' : 'Combo!', 'cheer');
    sfx.play('thunk'); sfx.play('right', { combo: combo - 1 });
    pulse(binEl(binId), 'gulp', 320);
  };
  if (reduced()) {
    f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });
    after(130, () => { f.remove(); lid(binId, false); landed(); });
  } else {
    const m = mouthOf(binId);
    const k = Math.min(0.7, (m.w * 0.62) / from.size);
    const above = { x: m.x, y: m.y - from.size * k * 0.5 - 4, size: from.size };
    const a = f.animate(arc(from, above, k, (m.x > from.x ? 1 : -1) * 24), { duration: FLY_MS, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'forwards' });
    a.onfinish = () => {
      if (id !== runId) { f.remove(); return; }
      // from here the item is inside the bin's own slot, which ends at the rim, so it sinks out of sight
      const slot = binEl(binId).querySelector('.gbin-slot');
      const box = slot.getBoundingClientRect();
      const o = gs.getBoundingClientRect();
      const size = from.size * k;
      const inner = document.createElement('span');
      inner.className = 'flyer';
      inner.innerHTML = f.innerHTML;
      inner.style.width = inner.style.height = `${size}px`;
      inner.style.left = `${o.left + above.x - size / 2 - box.left}px`;
      inner.style.top = `${o.top + above.y - size / 2 - box.top}px`;
      slot.append(inner);
      f.remove();
      inner.animate([{ translate: '0 0' }, { translate: `0 ${size + 14}px` }], { duration: SINK_MS, easing: 'cubic-bezier(.5,0,1,1)', fill: 'forwards' }).onfinish = () => inner.remove();
    };
    after(FLY_MS + 90, () => landed());
    after(FLY_MS + SINK_MS + 40, () => { lid(binId, false); sfx.play('lid'); });
  }
  if (cleared) after(900, () => finish(true));
}

function wrong(p, binId, from) {
  const g = G, id = runId;
  g.locked = true;
  g.streak = 0;
  g.mistakes++;
  if (!g.missed.includes(p.item)) g.missed.push(p.item);
  drawCounts();
  p.el.classList.add('away');
  nameTag.hidden = true;
  const f = flyer(p, from);
  lid(binId, true);
  sfx.play('whoosh');
  const home = () => {
    f.remove();
    if (id !== runId) return;
    p.el.classList.remove('away');
    p.goes = true;
    p.el.style.setProperty('--bc', BIN_HEX[p.item.bin]);
    p.el.classList.add('flagged');
    drawHand();
  };
  const bounce = () => {
    if (id !== runId) { f.remove(); return; }
    sfx.play('wrong');
    shake(stageEl);
    pulse(binEl(binId), 'nope', 320);
    gs.classList.add('flash'); after(260, () => gs.classList.remove('flash'));
    after(240, () => showMistake(p));
  };
  if (reduced()) {
    f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });
    after(130, () => { lid(binId, false); home(); bounce(); });
    return;
  }
  const m = mouthOf(binId);
  const k = Math.min(0.75, (m.w * 0.62) / from.size);
  const rim = { x: m.x, y: m.y - from.size * k * 0.4, size: from.size };
  f.animate(arc(from, rim, k, 20), { duration: FLY_MS, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'forwards' });
  after(FLY_MS, () => {
    bounce();
    const back = whereIs(p);
    const frames = arc({ ...back }, rim, k, -200).reverse();      // the same arc home, ending in its slot
    f.style.left = `${back.x - from.size / 2}px`;
    f.style.top = `${back.y - from.size / 2}px`;
    for (const a of f.getAnimations()) a.cancel();
    f.animate(frames, { duration: BACK_MS, easing: 'cubic-bezier(.3,0,.5,1)', fill: 'forwards' });
    after(120, () => lid(binId, false));
    after(BACK_MS, home);
  });
}

function showMistake(p) {
  if (!G) return;
  G.mistake = { at: performance.now(), age: 0 };
  const it = p.item;
  mistakeEl.style.setProperty('--bc', BIN_HEX[it.bin]);
  $('#m-title').textContent = `Not quite. ${it.name} goes in ${BIN_NAME[it.bin]}.`;
  $('#m-why').textContent = it.why;
  $('#m-bin').innerHTML = icon(it.bin);
  mistakeEl.hidden = false;
  pulse(mistakeEl, 'in', 400);
  gs.classList.add('reading');
  const extra = G.occ.size >= G.cap ? 'The pile is full, so you lose 3 seconds.' : `${G.level.drop > 1 ? 'More items are' : 'One more item is'} about to fall on the pile.`;
  say(`Not quite. ${it.name} goes in ${BIN_NAME[it.bin]}. ${it.why} ${extra}`);
  const card = G.mistake;
  const bar = $('#m-bar');
  bar.getAnimations().forEach(a => a.cancel());
  bar.animate([{ scale: '1 1' }, { scale: '0 1' }], { duration: CARD_MS, fill: 'forwards' });
  after(CARD_GUARD, () => { card.armed = true; });
  after(CARD_MS, () => { if (G && G.mistake === card) dismissMistake(); });
}

function dismissMistake() {
  const g = G;
  if (!g || !g.mistake) return;
  g.mistake = null;
  mistakeEl.hidden = true;
  gs.classList.remove('reading');
  penalty();
}

function penalty() {
  const g = G;
  const room = Math.min(g.level.drop, g.cap - g.occ.size);
  if (room <= 0) {
    g.left = Math.max(0, g.left - 3000);
    const r = $('#timer').getBoundingClientRect();
    popText(gs, r.left + r.width / 2, r.bottom + 44, '-3s', 'bad big');
    pulse($('#timer'), 'hit', 500);
    sfx.play('drop');
    say(`The pile is full. You lost 3 seconds.`);
    g.locked = false;
    drawClock();
    if (g.left === 0) finish(false);
    return;
  }
  for (let i = 0; i < room; i++) after(i * 190, () => dropOne(i === 0 ? `+${room} item${room > 1 ? 's' : ''}` : ''));
  after((room - 1) * 190 + 40, () => { g.locked = false; });
  say(`${room > 1 ? `${room} more items` : 'One more item'} fell on the pile.`);
}

function dropOne(label) {
  const g = G, id = runId;
  if (!g || g.state !== 'play' || g.occ.size >= g.cap) return;
  const slot = dropSlot(g.L, g.occ);
  if (slot < 0) return;
  const onPile = new Set([...g.occ.values()].map(p => p.item.id));
  const item = extraItem(g.pool, ITEMS, onPile, g.rnd);
  const p = put(item, slot);
  p.falling = true;
  p.el.classList.add('falling');
  drawCounts();
  pulse($('#leftpill'), 'hit', 500);
  if (label) {
    const r = $('#leftpill').getBoundingClientRect();
    popText(gs, r.left + r.width / 2, r.bottom + 44, label, 'bad big');
  }
  const land = () => {
    if (id !== runId || !p.el.isConnected) return;
    p.falling = false;
    p.el.classList.remove('falling');
    sfx.play('drop');
    shake(stageEl);
    const s = g.L.slots[p.slot], a = area.getBoundingClientRect();
    fx.dust(a.left + s.x, a.top + s.y + g.L.S * 0.34);
    if (!g.hand) setHand(topPiece());
    moveTag();
  };
  if (reduced()) {
    p.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    after(130, land);
  } else {
    const s = g.L.slots[slot];
    p.el.animate([{ translate: `0 ${-(s.y + g.L.S)}px`, rotate: '-60deg' }, { translate: '0 0', rotate: '0deg' }], { duration: FALL_MS, easing: 'cubic-bezier(.55,0,1,.65)' });
    after(FALL_MS, () => {
      land();
      if (p.el.isConnected) p.el.querySelector('.lift').animate([{ scale: '1 1' }, { scale: '1.1 .85' }, { scale: '1 1' }], { duration: 180 });
    });
  }
}

// ================================================================ a round

const levelOf = n => (n === 0 ? DAILY : LEVELS[n - 1]);

async function play(n) {
  const id = ++runId;
  G = null;
  const level = levelOf(n);
  const seed = Number(today().replace(/-/g, ''));
  const rnd = n === 0 ? mulberry32(seed) : Math.random.bind(Math);
  const { start, pool } = startPile(level, ITEMS, rnd);
  const cap = capFor(level);

  clearStage();
  const wasHidden = gs.hidden;
  enterPlay();
  if (wasHidden) await wipe(mapEl, gs, () => { mapEl.hidden = true; gs.hidden = false; });
  if (id !== runId) return;
  mapEl.hidden = true;

  G = {
    n, level, cap, rnd: n === 0 ? mulberry32(seed + 7) : rnd, pool, start,
    state: 'loading', left: level.time * 1000, shownSecs: null, said: new Set(), freeIn: (level.free || 0) * 1000,
    occ: new Map(), L: null, W: 0, H: 0, hand: null, tasks: [], locked: false, mistake: null,
    score: 0, streak: 0, best_streak: 0, sorted: 0, mistakes: 0, missed: []
  };
  $('#level-chip').textContent = n === 0 ? 'Daily' : String(n);
  $('#level-word').textContent = n === 0 ? 'Pile' : 'Level';
  drawClock(); drawCounts();
  $('#left').textContent = String(level.start);

  // every picture the round could need: the pile first, then whatever might fall later
  const startModels = start.map(i => i.model);
  const loading = $('#loading'), bar = $('#load-bar');
  const showLater = setTimeout(() => { if (id === runId) loading.hidden = false; }, 150);
  await ready(startModels, f => { bar.style.transform = `scaleX(${f})`; });
  clearTimeout(showLater);
  loading.hidden = true;
  if (id !== runId) return;
  warm([...pool.map(i => i.model), ...ITEMS.map(i => i.model)]);
  document.documentElement.classList.toggle('no-art', unavailable());

  relayout();
  const order = G.L.order.slice(0, start.length);
  const bag = mix(start, G.rnd);
  order.forEach((slot, i) => {
    const p = put(bag[i], slot);
    if (!reduced()) {
      const s = G.L.slots[slot];
      p.el.animate([{ translate: `0 ${-(s.y + G.L.S)}px`, rotate: `${(i % 2 ? 1 : -1) * 70}deg`, opacity: 1 }, { translate: '0 0', rotate: '0deg', opacity: 1 }],
        { duration: 440, delay: i * Math.min(60, 900 / start.length), easing: 'cubic-bezier(.55,0,.9,.7)', fill: 'backwards' });
    }
  });
  after(480, () => sfx.play('drop'));
  after(820, () => sfx.play('drop'));
  drawCounts();

  G.state = 'count';
  const steps = ['3', '2', '1', 'Go'];
  const g = G;
  steps.forEach((text, i) => after(300 + i * 620, () => {
    countEl.hidden = false;
    countEl.innerHTML = `<b class="${text === 'Go' ? 'go' : ''}">${text}</b>`;
    sfx.play(text === 'Go' ? 'pick' : 'tick');
    say(text);
  }));
  after(300 + 3 * 620 + 360, () => {
    countEl.hidden = true;
    g.state = 'play';
    setHand(topPiece());
    if (gs.contains(document.activeElement) || document.activeElement === document.body) g.hand.el.focus({ preventScroll: true });
    say(`${g.occ.size} items. ${g.hand.item.name} is in your hand.`);
  });
}

function clearStage() {
  pause && pause.close();
  layer.replaceChildren();
  gs.querySelectorAll('.flyer, .gpop, .gov-results').forEach(n => n.remove());
  binsEl.querySelectorAll('.gbin').forEach(b => { b.holds = 0; b.classList.remove('open', 'target'); });
  fx.clear();
  mistakeEl.hidden = true;
  countEl.hidden = true;
  nameTag.hidden = true;
  handEl.innerHTML = ''; handEl.classList.add('empty');
  gs.classList.remove('reading', 'flash', 'low-time', 'over');
  $('#timer').classList.remove('low');
}

function toMap(focusLevel) {
  const from = gs.hidden ? null : gs;
  runId++;
  G = null;
  const swap = () => { clearStage(); gs.hidden = true; mapEl.hidden = false; exitPlay(); drawMap(); };
  wipe(from, mapEl, swap).then(() => {
    const b = $(`[data-level="${focusLevel || currentLevel(loadPile(), LEVELS.length)}"]`, $('#nodes'));
    if (b) b.focus({ preventScroll: true });
  });
}

// ================================================================ results

function finish(won) {
  const g = G;
  if (!g || g.state === 'over') return;
  g.state = 'over';
  g.tasks = [];
  gs.classList.remove('low-time', 'reading');
  gs.classList.add('over');
  mistakeEl.hidden = true;
  nameTag.hidden = true;

  const leftSecs = Math.floor(g.left / 1000);
  const bonus = won ? 20 * leftSecs : 0;
  const total = g.score + bonus;
  let n = 0;
  if (won) {
    const share = g.left / (g.level.time * 1000);
    n = share >= 0.45 && g.mistakes <= 1 ? 3 : share >= 0.3 ? 2 : 1;
  }
  const data = loadPile();
  let best = total, isNew = total > 0;
  if (g.n === 0) {
    const was = data.daily && data.daily.date === today() ? data.daily.best : null;
    best = Math.max(was || 0, total); isNew = total > 0 && (was === null || total > was);
    data.daily = { date: today(), best };
  } else {
    const was = data.levels[g.n];
    // a loss never writes a record: stars and best scores are for cleared piles
    if (won) {
      best = Math.max(was ? was.best : 0, total); isNew = !was || total > was.best;
      data.levels[g.n] = { stars: Math.max(was ? was.stars : 0, n), best };
    } else { best = was ? was.best : 0; isNew = false; }
  }
  savePile(data);

  const hasNext = won && g.n > 0 && g.n < LEVELS.length;
  const left = g.occ.size;
  const title = won ? 'Pile cleared!' : 'Time’s up.';
  const where = g.n === 0 ? 'Daily pile' : `Level ${g.n} · ${g.level.name}`;
  const misses = g.missed.slice(0, 4);
  sfx.play(won ? 'win' : 'lose');
  const ov = overlay(gs, {
    cls: `gov-results ${won ? 'won' : 'lost'}`, label: title,
    html: `<p class="glabel">${where}</p><h2 class="gtitle">${title}</h2>
      ${won && g.n > 0 ? starRow(0, 'huge') : ''}
      ${won ? '' : `<p class="gleft"><b>${left}</b> left on the pile.</p>`}
      <ul class="gfacts">
        <li class="main"><b id="r-score">${total}</b><span>score</span></li>
        <li><b>${g.n === 0 || won || best ? best : '-'}</b><span>${g.n === 0 ? 'today’s best' : 'best'}</span></li>
        <li><b>${g.mistakes}</b><span>${g.mistakes === 1 ? 'mistake' : 'mistakes'}</span></li>
      </ul>
      <p class="gnotes">${isNew ? '<span class="gchip gold">New best!</span>' : ''}${bonus ? `<span class="gchip">+${bonus} time bonus</span>` : ''}${g.best_streak > 2 ? `<span class="gchip">${g.best_streak} in a row</span>` : ''}</p>
      ${misses.length ? `<div class="gmiss"><h3>Ones to remember</h3><ul>${misses.map(it => `<li style="--bc:${BIN_HEX[it.bin]}"><span class="mthumb">${pictureOf(it.model) ? `<img alt="" src="${pictureOf(it.model)}">` : ''}</span><div><b>${it.name}</b><span class="goes">${icon(it.bin)}Goes in ${BIN_NAME[it.bin]}</span><p>${it.why}</p></div></li>`).join('')}</ul></div>` : '<p class="gclean">No wrong bins. Clean sweep.</p>'}
      <div class="gactions">
        ${hasNext ? '<button type="button" class="gbtn primary" data-act="next">Next level</button><button type="button" class="gbtn" data-act="again">Replay</button>' : '<button type="button" class="gbtn primary" data-act="again">Try again</button>'}
        <button type="button" class="gbtn" data-act="levels">Levels</button>
        <a class="gbtn" href="play.html">All games</a>
      </div>`
  });
  carryLinks(ov.el);
  ov.el.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    sfx.play('tap');
    if (b.dataset.act === 'next') play(g.n + 1);
    else if (b.dataset.act === 'again') play(g.n);
    else toMap(hasNext ? g.n + 1 : g.n);
  });
  ov.focus('.gbtn.primary');
  const row = ov.el.querySelector('.gstars');
  if (row) { row.setAttribute('aria-label', `${n} of 3 stars`); stars(row, n, fx); }
  if (won) fx.rain([BIN_HEX.recycle, BIN_HEX.compost, BIN_HEX.dropoff, GOLD, '#ffffff'], 90);
  say(`${title} ${won ? `${n} of 3 stars. ` : `${left} left on the pile. `}Score ${total}.`);
}

// ================================================================ controls

const pause = createPause({
  root: gs,
  onPause() { gs.classList.add('paused'); gs.getAnimations({ subtree: true }).forEach(a => a.pause()); },
  onResume() {
    gs.classList.remove('paused');
    gs.getAnimations({ subtree: true }).forEach(a => a.play());
    last = 0;
    if (G && G.hand && playable()) G.hand.el.focus({ preventScroll: true });
  },
  onRestart() { gs.classList.remove('paused'); if (G) play(G.n); },
  onLevels() { gs.classList.remove('paused'); toMap(G && G.n); },
  extra: () => (G ? (G.n === 0 ? 'Daily pile' : `Level ${G.n}: ${G.level.name}`) : '')
});
const canPause = () => G && (G.state === 'play' || G.state === 'count');

BIN_IDS.forEach((id, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'gbin'; b.dataset.bin = id;
  b.setAttribute('aria-label', `${BIN_NAME[id]}, key ${i + 1}`);
  b.setAttribute('aria-keyshortcuts', String(i + 1));
  b.innerHTML = `<span class="gbin-lid"></span><span class="gbin-back"></span><span class="gbin-slot"></span><span class="gbin-body"><span class="gbin-badge">${icon(id)}</span><span class="gbin-name">${BIN_NAME[id]}</span></span><span class="key" aria-hidden="true">${i + 1}</span>`;
  b.addEventListener('click', e => { if (e.detail > 0) b.blur(); send(id); });
  binsEl.append(b);
});

// the item nearest the finger wins, and among close ones the one on top
function hit(x, y) {
  const a = area.getBoundingClientRect();
  let best = null, z = -1, near = null, nd = Infinity;
  for (const p of G.occ.values()) {
    if (p.falling) continue;
    const s = G.L.slots[p.slot];
    const d = Math.hypot(a.left + s.x - x, a.top + s.y - y);
    if (d < G.L.S * 0.42) { const zz = s.z + (G.hand === p ? 1000 : 0); if (zz > z) { z = zz; best = p; } }
    if (d < G.L.S * 0.6 && d < nd) { nd = d; near = p; }
  }
  return best || near;
}
const binAt = (x, y) => [...binsEl.children].find(b => {
  const r = b.getBoundingClientRect();
  return x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 28 && y <= r.bottom + 12;
});

let drag = null;
function endDrag() {
  if (!drag) return;
  const { p } = drag;
  p.el.classList.remove('dragging');
  p.el.style.translate = '';
  binsEl.querySelectorAll('.target').forEach(b => b.classList.remove('target'));
  gs.classList.remove('is-dragging');
  drag = null;
  moveTag();
}
stageEl.addEventListener('pointerdown', e => {
  if (!playable() || !e.isPrimary || e.button > 0) return;
  const p = hit(e.clientX, e.clientY);
  if (!p) return;
  e.preventDefault();
  setHand(p, true);
  p.el.focus({ preventScroll: true });
  drag = { p, x: e.clientX, y: e.clientY, pid: e.pointerId, moved: false };
  try { stageEl.setPointerCapture(e.pointerId); } catch (err) {}
});
stageEl.addEventListener('pointermove', e => {
  if (!drag) {
    if (e.pointerType === 'mouse' && playable()) {
      const p = hit(e.clientX, e.clientY);
      layer.querySelectorAll('.hover').forEach(n => { if (!p || n !== p.el) n.classList.remove('hover'); });
      if (p) p.el.classList.add('hover');
      stageEl.style.cursor = p ? 'grab' : '';
    }
    return;
  }
  if (e.pointerId !== drag.pid) return;
  if (!playable()) { endDrag(); return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 8) return;
  drag.moved = true;
  drag.p.el.classList.add('dragging');
  gs.classList.add('is-dragging');
  nameTag.hidden = true;
  drag.p.el.style.translate = `${dx}px ${dy}px`;
  const over = binAt(e.clientX, e.clientY);
  [...binsEl.children].forEach(b => b.classList.toggle('target', b === over));
});
stageEl.addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  const { p, moved, x, y } = drag;
  if (!moved) { drag = null; return; }
  const over = binAt(e.clientX, e.clientY);
  const at = whereIs(p);
  at.x += e.clientX - x; at.y += e.clientY - y; at.size = G.L.S * 1.15;
  const dx = e.clientX - x, dy = e.clientY - y;
  endDrag();
  if (over && playable() && G.hand === p) send(over.dataset.bin, at);
  else if (!reduced()) p.el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(.22,.8,.24,1)' });
});
stageEl.addEventListener('pointercancel', endDrag);

// any tap closes the mistake card, and does nothing else
gs.addEventListener('click', e => {
  if (!G || !G.mistake || pause.isOpen || e.target.closest('.ghud, .gov')) return;
  e.stopPropagation(); e.preventDefault();
  if (G.mistake.armed) dismissMistake();
}, true);

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'm') { sfx.toggle(); return; }
  if (gs.hidden || !G) return;
  if ((k === 'p' || k === 'escape') && canPause()) { e.preventDefault(); endDrag(); pause.toggle(); return; }
  if (pause.isOpen || G.state !== 'play') return;
  if (G.mistake) {
    if (k === 'tab' || k === 'shift') return;
    e.preventDefault();
    if (G.mistake.armed) dismissMistake();
    return;
  }
  const i = '1234'.indexOf(k);
  if (k.length === 1 && i >= 0) { e.preventDefault(); send(BIN_IDS[i]); return; }
  const dir = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (dir && playable()) { e.preventDefault(); moveHand(...dir); }
});

$('#pause-btn').addEventListener('click', () => { sfx.play('tap'); if (canPause()) pause.open(); });
sfx.bindButton($('#mute-btn'));
sfx.bindButton($('#mute-map'));

document.addEventListener('visibilitychange', () => {
  last = 0;
  if (document.hidden && canPause()) { endDrag(); pause.open(); }
});

let resizeTimer = 0;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!mapEl.hidden) placeNodes();
    if (G && G.L && !gs.hidden) { endDrag(); relayout(); }
  }, 120);
});

$('#nodes').addEventListener('click', e => {
  const b = e.target.closest('[data-level]');
  if (!b) return;
  sfx.play('tap');
  const n = Number(b.dataset.level);
  howTo(() => levelCard(n));
});
$('#quick-play').addEventListener('click', () => { sfx.play('tap'); const n = Number($('#quick-play').dataset.level); howTo(() => levelCard(n)); });
$('#daily-btn').addEventListener('click', () => { sfx.play('tap'); howTo(() => play(0)); });
addEventListener('pageshow', () => { if (!mapEl.hidden) drawMap(); });

raf = requestAnimationFrame(loop);
drawMap();
// draw the next level's pictures while the map is being read, then the rest
const now = LEVELS[currentLevel(loadPile(), LEVELS.length) - 1];
setTimeout(() => { warm(poolIds(now)); warm(ITEMS.map(i => i.model)); }, 250);

window.__pile = {
  get G() { return G; }, play, toMap, pause,
  send: bin => send(bin),
  // for checks: jump the clock
  setLeft(ms) { if (G) G.left = ms; }
};
