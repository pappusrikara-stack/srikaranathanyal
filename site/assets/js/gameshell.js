// What the arcade screens share: full-screen play, the pause menu, wipes and the small effects.
// It knows nothing about the sorting experiment.
import { withQuery } from './links.js';
import { sfx } from './sfx.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => motion.matches;
export const GOLD = '#ffc83d';
export const BIN_HEX = { recycle: '#3f7bff', compost: '#36b35c', trash: '#9aa4ad', dropoff: '#ff5f52' };

export function enterPlay() {
  if (document.documentElement.classList.contains('playing')) return;
  window.scrollTo({ top: 0, behavior: 'instant' });
  document.documentElement.classList.add('playing');
}
export function exitPlay() { document.documentElement.classList.remove('playing'); }

// ---------------------------------------------------------------- overlays: a scrim, a card, focus kept inside
export function overlay(parent, { cls = '', label = '', html = '' } = {}) {
  const el = document.createElement('div');
  el.className = `gov ${cls}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', label);
  el.innerHTML = `<div class="gov-card gpanel">${html}</div>`;
  const before = document.activeElement;
  el.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const f = [...el.querySelectorAll('button, a[href]')].filter(n => !n.disabled && n.offsetParent);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  parent.append(el);
  return {
    el,
    focus(sel = '.gbtn') { const b = el.querySelector(sel); if (b) b.focus({ preventScroll: true }); },
    close({ restore = true } = {}) {
      el.remove();
      if (restore && before && before.isConnected && before.focus) before.focus({ preventScroll: true });
    }
  };
}

// The pause menu. `extra` is a short line under the title.
export function createPause({ root, onPause, onResume, onRestart, onLevels = null, extra = () => '' }) {
  let ov = null;
  const api = {
    get isOpen() { return !!ov; },
    open() {
      if (ov) return;
      if (onPause) onPause();
      const line = extra();
      ov = overlay(root, {
        cls: 'gov-pause', label: 'Paused',
        html: `<h2 class="gtitle">Paused</h2>${line ? `<p class="gsub">${line}</p>` : ''}
          <div class="gstack">
            <button type="button" class="gbtn primary" data-act="resume">Resume</button>
            <button type="button" class="gbtn" data-act="restart">Restart</button>
            ${onLevels ? '<button type="button" class="gbtn" data-act="levels">Levels</button>' : ''}
            <a class="gbtn" href="play.html">All games</a>
          </div>`
      });
      ov.el.querySelector('a').href = withQuery('play.html');
      ov.el.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        sfx.play('tap');
        if (b.dataset.act === 'resume') api.resume();
        else if (b.dataset.act === 'restart') { api.close(); onRestart(); }
        else { api.close(); onLevels(); }
      });
      ov.focus();
    },
    close() { if (ov) { ov.close(); ov = null; } },
    resume() { if (!ov) return; api.close(); onResume(); },
    toggle() { if (ov) api.resume(); else api.open(); }
  };
  return api;
}

// ---------------------------------------------------------------- screen change
export function wipe(fromEl, toEl, swap) {
  const run = () => { if (swap) swap(); else { if (fromEl) fromEl.hidden = true; if (toEl) toEl.hidden = false; } };
  if (reduced() || !fromEl || fromEl.hidden) { run(); if (toEl) pulse(toEl, 'wipe-in'); return Promise.resolve(); }
  fromEl.classList.add('wipe-out');
  return new Promise(done => setTimeout(() => {
    fromEl.classList.remove('wipe-out');
    run();
    if (toEl) pulse(toEl, 'wipe-in');
    done();
  }, 180));
}

// restart a one-shot CSS animation
export function pulse(el, cls, ms = 600) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  clearTimeout(el['_t' + cls]);
  el['_t' + cls] = setTimeout(() => el.classList.remove(cls), ms);
}

export function shake(el) {
  if (reduced()) return;
  el.animate(
    [[0, 0], [7, 2], [-6, -2], [4, 1], [-3, -1], [1, 0], [0, 0]].map(([x, y]) => ({ translate: `${x}px ${y}px` })),
    { duration: 280, easing: 'linear' }
  );
}

// ---------------------------------------------------------------- particles on one shared canvas
export function createFx(host) {
  const cv = document.createElement('canvas');
  cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true');
  host.append(cv);
  const g = cv.getContext('2d');
  let bits = [], raf = 0, last = 0;
  function size() {
    const r = host.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) {
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    }
    g.setTransform(d, 0, 0, d, 0, 0);
    return r;
  }
  function step(now) {
    const dt = Math.min(0.04, last ? (now - last) / 1000 : 0.016);
    last = now;
    const r = size();
    g.clearRect(0, 0, r.width, r.height);
    bits = bits.filter(b => (b.t += dt) < b.life);
    for (const b of bits) {
      b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      g.save();
      g.globalAlpha = Math.min(1, (1 - b.t / b.life) * 1.8);
      g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.c;
      if (b.round) { g.beginPath(); g.arc(0, 0, b.s * (b.grow ? 1 + b.t * 2 : 1) / 2, 0, 7); g.fill(); }
      else g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66);
      g.restore();
    }
    if (bits.length) raf = requestAnimationFrame(step); else { raf = 0; last = 0; g.clearRect(0, 0, r.width, r.height); }
  }
  function go() { if (!raf) raf = requestAnimationFrame(step); }
  // x and y are page coordinates
  const local = (x, y) => { const r = host.getBoundingClientRect(); return [x - r.left, y - r.top]; };
  return {
    el: cv,
    burst(x, y, colors, n = 16, power = 1) {
      if (reduced()) return;
      const [lx, ly] = local(x, y);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = (260 + Math.random() * 380) * power;
        bits.push({ x: lx, y: ly, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1400, a: Math.random() * 6, va: (Math.random() - 0.5) * 14,
          s: 6 + Math.random() * 8, c: colors[i % colors.length], t: 0, life: 0.65 + Math.random() * 0.15, round: i % 3 === 0 });
      }
      go();
    },
    dust(x, y) {
      if (reduced()) return;
      const [lx, ly] = local(x, y);
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        bits.push({ x: lx + side * Math.random() * 20, y: ly, vx: side * (60 + Math.random() * 120), vy: -20 - Math.random() * 60, g: 160, a: 0, va: 0,
          s: 8 + Math.random() * 9, c: 'rgba(184,190,220,.75)', t: 0, life: 0.45, round: true, grow: true });
      }
      go();
    },
    rain(colors, n = 90) {
      if (reduced()) return;
      const r = host.getBoundingClientRect();
      for (let i = 0; i < n; i++) {
        bits.push({ x: Math.random() * r.width, y: -20 - Math.random() * r.height * 0.5, vx: (Math.random() - 0.5) * 80, vy: 80 + Math.random() * 160, g: 220,
          a: Math.random() * 6, va: (Math.random() - 0.5) * 10, s: 8 + Math.random() * 8, c: colors[i % colors.length], t: 0, life: 2.4 + Math.random() });
      }
      go();
    },
    clear() { bits = []; }
  };
}

// a score or a note that rises and fades. x and y are page coordinates.
export function popText(host, x, y, text, cls = '') {
  const r = host.getBoundingClientRect();
  const el = document.createElement('b');
  el.className = `gpop ${cls}`; el.textContent = text; el.setAttribute('aria-hidden', 'true');
  el.style.left = `${Math.max(50, Math.min(r.width - 50, x - r.left))}px`;
  el.style.top = `${y - r.top}px`;
  host.append(el);
  setTimeout(() => el.remove(), 800);
}

const STAR = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3.5l6 12.9 14 1.8-10.3 9.7 2.7 13.9L24 34.9l-12.4 6.9 2.7-13.9L4 18.2l14-1.8z" stroke-linejoin="round"/></svg>';
export const starRow = (n, cls = '') => `<span class="gstars ${cls}" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;

// Light the first n stars one by one, with a chime and a burst for each.
export function stars(el, n, fx) {
  const all = [...el.querySelectorAll('i')];
  all.forEach(s => s.classList.remove('on', 'pop'));
  if (reduced()) { all.forEach((s, i) => s.classList.toggle('on', i < n)); if (n) sfx.play('star'); return; }
  all.slice(0, n).forEach((s, i) => setTimeout(() => {
    if (!s.isConnected) return;
    s.classList.add('on', 'pop');
    sfx.play('star');
    if (fx) { const r = s.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, [GOLD, '#fff2b8', '#ff8a3d'], 10, 0.75); }
  }, 360 + i * 280));
}

const PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/></svg>';

// Gives a card game its pause button, its mute button, the P, Esc and M keys, and auto-pause on a hidden tab.
// `active` says whether there is a round to pause.
export function playChrome(hud, { active, onRestart, onPause = () => {}, onResume = () => {} }) {
  const pauseBtn = document.createElement('button');
  pauseBtn.type = 'button'; pauseBtn.className = 'ground'; pauseBtn.setAttribute('aria-label', 'Pause'); pauseBtn.innerHTML = PAUSE_ICON;
  const muteBtn = document.createElement('button');
  muteBtn.type = 'button'; muteBtn.className = 'ground';
  hud.prepend(pauseBtn); hud.append(muteBtn);
  sfx.bindButton(muteBtn);
  const frozen = on => {
    document.documentElement.classList.toggle('held', on);
  };
  const pause = createPause({
    root: document.body,
    onPause() { frozen(true); onPause(); },
    onResume() { frozen(false); onResume(); },
    onRestart() { frozen(false); onRestart(); }
  });
  pauseBtn.addEventListener('click', () => { sfx.play('tap'); if (active()) pause.open(); });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'm') { sfx.toggle(); return; }
    if ((k === 'p' || k === 'escape') && active()) { e.preventDefault(); pause.toggle(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && active()) pause.open(); });
  return pause;
}

// the middle of an element, in page coordinates
export const centreOf = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

// every button marked data-sfx makes the same small tap
document.addEventListener('click', e => { if (e.target instanceof Element && e.target.closest('[data-sfx]')) sfx.play('tap'); }, true);
