// The shell the games share: screens, best scores, the toast, results, countdown and keys.
// It knows nothing about the sorting experiment.
import { BINS } from './items.js';

export const BIN_IDS = BINS.map(b => b.id);
export const BIN_NAME = Object.fromEntries(BINS.map(b => [b.id, b.name]));
export const BIN_COLOR = { recycle: 'var(--accent)', compost: 'var(--compost-deep)', trash: 'var(--bin-trash)', dropoff: 'var(--dropoff-deep)' };

const motion = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => motion.matches;
export const icon = id => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
export const $ = (s, r = document) => r.querySelector(s);

// ---------------------------------------------------------------- best scores stay in this browser
export function readBest(key) {
  try {
    const raw = localStorage.getItem(key);
    const n = Number(raw);
    return raw === null || !Number.isFinite(n) ? null : n;
  } catch (e) { return null; }
}
export function saveBest(key, score) {
  const before = readBest(key);
  const best = Math.max(before ?? 0, score);
  try { localStorage.setItem(key, String(best)); } catch (e) {}
  return { best, isNew: score > 0 && (before === null || score > before) };
}

// ---------------------------------------------------------------- screens

export function createShell(card) {
  const screens = Object.fromEntries([...card.querySelectorAll('.screen')].map(s => [s.dataset.screen, s]));
  let current = card.dataset.phase;

  function toCard() {
    if (document.documentElement.classList.contains('playing')) return;     // full-screen play never scrolls
    const r = card.getBoundingClientRect();
    const off = innerWidth <= 720 ? 76 : 80;
    if (r.top < 70 || r.top > innerHeight * 0.55 || (current === 'play' && Math.abs(r.top - off) > 4)) {
      window.scrollTo({ top: window.scrollY + r.top - off, behavior: reduced() ? 'auto' : 'smooth' });
    }
  }
  function show(name, { focus = true } = {}) {
    current = name;
    for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
    card.dataset.phase = name;
    if (!focus) return;
    const h = screens[name].querySelector('.screen-h');
    if (h) h.focus({ preventScroll: true });
    toCard();
  }
  // keys only count while the card is on screen, and never with a modifier held
  function keys(handler) {
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const r = card.getBoundingClientRect();
      if (r.bottom < innerHeight * 0.15 || r.top > innerHeight * 0.85) return;
      if (handler(e, current)) e.preventDefault();
    });
  }
  return { show, keys, get screen() { return current; } };
}

// ---------------------------------------------------------------- countdown: 3, 2, 1, Go

// `held` returns true while the game is paused, so a pause really stops the count.
export function countdown(el, { held = () => false, onStep = () => {} } = {}) {
  const steps = reduced() ? ['Go'] : ['3', '2', '1', 'Go'];
  const mine = el.countRun = (el.countRun || 0) + 1;
  return new Promise(done => {
    let i = 0;
    const next = () => {
      if (el.countRun !== mine) return;            // a restart took over
      if (i === steps.length) { done(); return; }
      el.textContent = '';
      const b = document.createElement('b');
      b.textContent = steps[i++];
      el.append(b);
      onStep(b.textContent);
      let left = 600;
      const wait = () => {
        if (el.countRun !== mine) return;
        if (!held()) left -= 100;
        if (left <= 0) next(); else setTimeout(wait, 100);
      };
      setTimeout(wait, 100);
    };
    next();
  });
}

// ---------------------------------------------------------------- toast: an icon and words, never colour alone

export function createToast(el) {
  let timer = 0;
  function hide() { clearTimeout(timer); el.dataset.state = 'idle'; }
  function show(ok, title, why = '', ms = 0) {
    clearTimeout(timer);
    el.innerHTML = '<span class="fb-mark" aria-hidden="true"></span><span class="toast-text"><b></b><span></span></span>';
    el.querySelector('.fb-mark').innerHTML = icon(ok ? 'check' : 'cross');
    el.querySelector('b').textContent = title;
    el.querySelector('.toast-text span').textContent = why;
    el.dataset.state = ok ? 'right' : 'wrong';
    if (ms) timer = setTimeout(hide, ms);
  }
  return { show, hide };
}

// ---------------------------------------------------------------- results

export function countUp(ring, num, score, pct) {
  const set = k => {
    num.textContent = String(Math.round(score * k));
    ring.style.setProperty('--pct', (pct * k * 100).toFixed(1));
  };
  if (reduced()) { set(1); return; }
  const t0 = performance.now();
  set(0);
  (function step(now) {
    const t = Math.min(1, Math.max(0, now - t0) / 900);
    set(1 - Math.pow(1 - t, 3));
    if (t < 1) requestAnimationFrame(step);
  })(t0);
}

export function showBest(el, result) {
  el.className = result.isNew ? 'best-chip new' : 'best-chip';
  el.textContent = result.isNew ? 'New best!' : `Your best: ${result.best}`;
}

// Small pictures of items. Loaded on demand so a page still works if 3D cannot load.
export function pictures(ids) {
  return import('./thumbs.js').then(m => m.thumbnails(ids)).catch(() => []);
}

export function addPicture(well, url) {
  if (!url || !well) return;
  const img = new Image();
  img.alt = ''; img.src = url;
  well.replaceChildren(img);
}

// "Ones to remember": up to six misses, each with its picture, its bin and the reason.
export function missList(list, emptyEl, items) {
  const shown = items.slice(0, 6);
  emptyEl.hidden = shown.length > 0;
  list.innerHTML = shown.map((it, i) => `
    <li class="miss" style="--i:${i}">
      <div class="thumb" aria-hidden="true"></div>
      <div class="tile-body">
        <p class="tile-head"><span class="t">${it.name}</span></p>
        <p class="meta"><span class="pill" style="--bc:${BIN_COLOR[it.bin]}"><i></i>Goes in ${BIN_NAME[it.bin]}</span></p>
        <p class="why">${it.why}</p>
      </div>
    </li>`).join('');
  const tiles = [...list.children];
  if (shown.length) pictures(shown.map(it => it.model)).then(urls => urls.forEach((u, i) => addPicture(tiles[i] && tiles[i].querySelector('.thumb'), u)));
}
