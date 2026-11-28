// The games page. It shows progress kept in this browser, and never loads the experiment.
import './links.js';
import { initReveals } from './reveal.js';
import { readBest } from './arcade.js';
import { sfx } from './sfx.js';
import './gameshell.js';                 // the tap sound on the tiles
import { layoutPile } from './pile-layout.js';
import { LEVELS } from './pile-levels.js';
import { loadPile, totalStars, starsOf, currentLevel } from './pile-store.js';
import { ready, pictureOf } from './pile-thumbs.js';

initReveals();
sfx.bindButton(document.getElementById('mute-btn'));
document.addEventListener('keydown', e => {
  if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && e.key.toLowerCase() === 'm') sfx.toggle();
});

function bests() {
  document.querySelectorAll('[data-badge]').forEach(el => {
    const b = readBest(el.dataset.badge);
    el.textContent = b === null ? 'New' : `${el.dataset.prefix || 'Best '}${b}${el.dataset.suffix || ''}`;
    el.classList.toggle('none', b === null);
  });
  const data = loadPile();
  const total = totalStars(data);
  document.getElementById('star-total').textContent = String(total);
  const badge = document.getElementById('pile-badge');
  badge.textContent = `${total} of 30 stars`;
  badge.classList.toggle('none', total === 0);
  const cur = currentLevel(data, LEVELS.length);
  document.getElementById('minimap').innerHTML = LEVELS.map(l => {
    const n = starsOf(data, l.n);
    return `<li class="got${n}${l.n === cur ? ' cur' : ''}">${l.n}</li>`;
  }).join('');
}
bests();
// coming back with the browser's Back button shows fresh scores
addEventListener('pageshow', bests);

// ---------- pictures on the tiles: one small render pass when the page is quiet, kept for this visit.
// If 3D is unavailable the tiles keep their drawn art.
const STORE = 'tot_hub_pictures_1';
const slots = [...document.querySelectorAll('[data-thumb]')];

function fill(urls) {
  for (const slot of slots) {
    const url = urls[slot.dataset.thumb];
    if (!url || slot.firstChild) continue;
    const img = new Image(); img.alt = ''; img.src = url;
    slot.append(img);
  }
}

async function draw() {
  const ids = [...new Set(slots.map(s => s.dataset.thumb))].slice(0, 10);
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(STORE)); } catch (e) {}
  if (saved && ids.every(id => saved[id])) { fill(saved); return; }
  try {
    const { thumbnails } = await import('./thumbs.js');
    const list = await thumbnails(ids, { px: 192 });
    const urls = Object.fromEntries(ids.map((id, i) => [id, list[i]]));
    fill(urls);
    try { sessionStorage.setItem(STORE, JSON.stringify(urls)); } catch (e) {}
  } catch (e) {
    console.warn('card pictures unavailable', e && e.message);
  }
}

// the little heap on the Pile Up tile uses the same slot maths as the game
const HEAP = ['glassJar', 'cardboardBox', 'bananaPeel', 'sodaCan', 'chipBag', 'milkJug', 'pumpkin', 'batteryAA', 'waterBottle'];
function miniHeap() {
  const box = document.getElementById('miniheap');
  const W = box.clientWidth, H = box.clientHeight;
  if (!W || !H) return;
  const S = Math.round(Math.max(54, Math.min(112, H * 0.42, W * 0.23)));
  const L = layoutPile(W, H, 14, { S });
  const floor = `<i class="pile-floor" style="width:${Math.min(W - 12, S * 5)}px;height:${S * 0.34}px;top:${L.floorY - S * 0.2}px"></i>`;
  box.innerHTML = floor + HEAP.map((id, i) => {
    const s = L.slots[L.order[i]], url = pictureOf(id);
    if (!url) return '';
    return `<img alt="" src="${url}" class="${i === HEAP.length - 1 ? 'top' : ''}" style="width:${S}px;height:${S}px;left:${s.x - S / 2}px;top:${s.y - S / 2}px;z-index:${s.z};rotate:${s.rot.toFixed(1)}deg;--i:${i}">`;
  }).join('');
}

const whenQuiet = () => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 2000 }) : setTimeout(go, 300));
async function go() {
  await draw();
  await ready(HEAP);
  miniHeap();
}
let resize = 0;
addEventListener('resize', () => { clearTimeout(resize); resize = setTimeout(miniHeap, 150); });
if (document.readyState === 'complete') whenQuiet(); else addEventListener('load', whenQuiet);
