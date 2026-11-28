// Pictures for the heap: each model is drawn once, trimmed to its own outline so every item fills
// its slot, and kept for this visit. Without 3D the heap uses name tokens instead.
const OUT = 192, DRAW = 256;
const STORE = 'tot_th192_';
const urls = new Map();
const tops = new Map();     // how far down its square each picture starts, 0 to 1
let mod = null, studio = null, idleTimer = 0, failed = false;
let queue = [], pumping = false;
const waiters = new Set();

function saved(id) {
  if (urls.has(id)) return urls.get(id);
  try {
    const u = sessionStorage.getItem(STORE + id);
    if (u) { const cut = u.indexOf('|'); tops.set(id, Number(u.slice(0, cut))); urls.set(id, u.slice(cut + 1)); return urls.get(id); }
  } catch (e) {}
  return null;
}
export const pictureOf = id => saved(id);
export const topOf = id => tops.get(id) ?? 0.1;
export const unavailable = () => failed;

function trim(src) {
  const work = document.createElement('canvas'); work.width = work.height = DRAW;
  const g = work.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0);
  const px = g.getImageData(0, 0, DRAW, DRAW).data;
  let x0 = DRAW, y0 = DRAW, x1 = 0, y1 = 0;
  for (let y = 0; y < DRAW; y++) for (let x = 0; x < DRAW; x++) {
    if (px[(y * DRAW + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < x0) { x0 = y0 = 0; x1 = y1 = DRAW - 1; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const k = Math.min((OUT - 6) / w, (OUT - 6) / h);
  const out = document.createElement('canvas'); out.width = out.height = OUT;
  const o = out.getContext('2d');
  o.imageSmoothingQuality = 'high';
  // centred across, and sitting low so that it rests on whatever is under it
  const top = (OUT - h * k) * 0.72;
  o.drawImage(work, x0, y0, w, h, (OUT - w * k) / 2, top, w * k, h * k);
  return { url: out.toDataURL('image/webp', 0.88), top: top / OUT };
}

const idle = fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 120 }) : setTimeout(fn, 16));

async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    if (!mod) mod = await import('./thumbs.js');
    await mod.fontsReady;
    while (queue.length) {
      await new Promise(done => idle(done));
      if (!studio) studio = mod.openStudio(DRAW);
      clearTimeout(idleTimer);
      for (const id of queue.splice(0, 3)) {
        if (saved(id)) continue;
        try {
          const { url, top } = trim(studio.draw(id));
          urls.set(id, url); tops.set(id, top);
          try { sessionStorage.setItem(STORE + id, `${top.toFixed(3)}|${url}`); } catch (e) {}
        } catch (e) { console.warn('item picture unavailable', id, e && e.message); urls.set(id, ''); }
      }
      waiters.forEach(w => w());
    }
    idleTimer = setTimeout(() => { if (studio) { studio.dispose(); studio = null; } }, 4000);
  } catch (e) {
    failed = true; queue = [];
    console.warn('item pictures unavailable', e && e.message);
  }
  pumping = false;
  waiters.forEach(w => w());
  if (queue.length && !failed) pump();
}

// put these at the front of the line
export function warm(ids, { first = false } = {}) {
  if (failed) return;
  const want = ids.filter(id => !saved(id) && !urls.has(id));
  queue = first ? [...want, ...queue.filter(id => !want.includes(id))] : [...queue, ...want.filter(id => !queue.includes(id))];
  if (queue.length) pump();
}

// resolves when every one of these is ready, reporting progress from 0 to 1
export function ready(ids, onProgress = () => {}) {
  warm(ids, { first: true });
  return new Promise(done => {
    let timer = 0;
    const check = () => {
      const have = ids.filter(id => saved(id) !== null || urls.has(id)).length;
      onProgress(ids.length ? have / ids.length : 1);
      if (failed || have === ids.length) { waiters.delete(check); clearTimeout(timer); done(); }
    };
    waiters.add(check);
    timer = setTimeout(() => { waiters.delete(check); done(); }, 12000);     // never leave the player waiting
    check();
  });
}
