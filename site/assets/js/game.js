// The one interactive moment: sort real items into four bins.
import { BINS, PRACTICE, FINAL, PASS_MARK } from './config.js';
import * as experiment from './experiment.js';

const $ = (s, r = document) => r.querySelector(s);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const BIN_COLOR = { recycle: 'var(--accent)', compost: 'var(--compost-deep)', trash: 'var(--bin-trash)', dropoff: 'var(--dropoff-deep)' };
const BIN_NAME = Object.fromEntries(BINS.map(b => [b.id, b.name]));
const lcFirst = t => (t[1] && t[1] === t[1].toUpperCase() && t[1] !== t[1].toLowerCase() ? t : t.charAt(0).toLowerCase() + t.slice(1));
const svgUse = id => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;

// ---------------------------------------------------------------- 3D stage (see stage.js)

const createStage = canvas => import('./stage.js').then(m => m.createStage(canvas));

// ---------------------------------------------------------------- game

export function initGame() {
  const card = $('#game-card');
  const screens = Object.fromEntries([...card.querySelectorAll('.screen')].map(s => [s.dataset.screen, s]));
  const canvas = $('#game-canvas');
  const pickEl = $('#pick');
  const feedback = $('#feedback');
  const fbInner = $('#fb-inner');
  const nextBtn = $('#fb-next');
  const live = $('#live');

  const S = { phase: 'start', variant: 'control', list: [], idx: 0, locked: true, practice: [], final: [], counted: true, played: false };
  let stagePromise = null, stage = null;

  function ensureStage() {
    if (!stagePromise) {
      stagePromise = createStage(canvas).then(s => (stage = s)).catch(err => {
        console.warn('3D game stage unavailable, using the plain card.', err && err.message);
        canvas.hidden = true; $('#fallback-item').hidden = false; stage = null; return null;
      });
    }
    return stagePromise;
  }
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { ensureStage(); o.disconnect(); } }, { rootMargin: '500px 0px' }).observe(card);

  // build the four bin buttons once
  BINS.forEach((b, i) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.dataset.bin = b.id; btn.style.setProperty('--bc', BIN_COLOR[b.id]);
    btn.setAttribute('aria-keyshortcuts', String(i + 1));
    btn.innerHTML = `${svgUse(b.id)}<span>${b.name}</span><kbd aria-hidden="true">${i + 1}</kbd><span class="mark" aria-hidden="true"></span>`;
    btn.addEventListener('click', () => answer(b.id));
    btn.addEventListener('pointerenter', () => stage && stage.peek(b.id));
    btn.addEventListener('pointerleave', () => stage && stage.peek(null));
    btn.addEventListener('focus', () => stage && stage.peek(b.id));
    btn.addEventListener('blur', () => stage && stage.peek(null));
    pickEl.append(btn);
  });
  // guide list
  $('#guide-list').innerHTML = BINS.map(b => `<li style="--bc:${BIN_COLOR[b.id]}"><span class="sw">${svgUse(b.id)}</span><div><h4>${b.name}</h4><p>${b.note ? '<i>' + b.note.charAt(0).toUpperCase() + b.note.slice(1) + '.</i> ' : ''}${b.short}</p><p class="ex">${b.examples.slice(0, 3).map(lcFirst).join(', ')}.</p></div></li>`).join('');

  function show(name, { focus = true } = {}) {
    S.screen = name;
    Object.entries(screens).forEach(([k, el]) => { el.hidden = k !== name; });
    card.dataset.phase = name;
    try { stage && stage.setActive(name === 'start' || name === 'play'); } catch (e) {}
    if (focus && name !== 'play') { const h = screens[name].querySelector('.screen-h'); if (h) h.focus({ preventScroll: true }); }
    const r = card.getBoundingClientRect();
    const off = innerWidth <= 720 ? 76 : 80;     // nav height plus a little air
    if (focus && (r.top < 70 || r.top > innerHeight * 0.55 || (name === 'play' && Math.abs(r.top - off) > 4))) window.scrollTo({ top: window.scrollY + r.top - off, behavior: reduced() ? 'auto' : 'smooth' });
  }

  function buildDots(n) {
    const d = $('#dots'); d.innerHTML = '';
    for (let i = 0; i < n; i++) d.append(document.createElement('i'));
  }

  function showItem() {
    const it = S.list[S.idx];
    const isPractice = S.phase === 'practice';
    const label = `${isPractice ? 'Practice' : 'Final round'} ${S.idx + 1} of ${S.list.length}`;
    $('#phase-label').textContent = label;
    [...$('#dots').children].forEach((d, i) => { d.className = i < S.idx ? 'done' : i === S.idx ? 'now' : ''; });
    $('#item-name').textContent = it.name;
    $('#fallback-item').textContent = it.name;
    live.textContent = `${label}: ${it.name}. Choose a bin.`;
    pickEl.classList.remove('reveal-on');
    pickEl.querySelectorAll('button').forEach(b => { b.classList.remove('is-right', 'is-picked', 'is-wrong'); b.removeAttribute('aria-disabled'); b.querySelector('.mark').innerHTML = ''; });
    const showFb = isPractice && S.variant === 'instant_feedback';
    feedback.hidden = !showFb;
    fbInner.dataset.state = 'idle';
    S.locked = false;
    ensureStage().then(s => { if (s) s.show(it.model); });
  }

  function begin(phase) {
    S.phase = phase;
    S.list = phase === 'practice' ? PRACTICE : FINAL;
    S.idx = 0;
    buildDots(S.list.length);
    show('play');
    showItem();
    // keep the pick buttons reachable after the screen swap
  }

  function answer(binId) {
    if (S.locked || S.screen !== 'play') return;
    S.locked = true;
    const it = S.list[S.idx];
    const ok = binId === it.bin;
    (S.phase === 'practice' ? S.practice : S.final).push({ item: it, picked: binId, ok });
    try { stage && stage.sort(binId); } catch (e) {}
    if (S.phase === 'practice' && S.variant === 'instant_feedback') {
      try { stage && stage.reveal(it.bin); } catch (e) {}
      pickEl.classList.add('reveal-on');
      pickEl.querySelectorAll('button').forEach(b => {
        b.setAttribute('aria-disabled', 'true');
        if (b.dataset.bin === it.bin) { b.classList.add('is-right'); b.querySelector('.mark').innerHTML = svgUse('check'); }
        if (b.dataset.bin === binId) { b.classList.add('is-picked'); if (!ok) { b.classList.add('is-wrong'); b.querySelector('.mark').innerHTML = svgUse('cross'); } }
      });
      fbInner.dataset.state = ok ? 'right' : 'wrong';
      $('#fb-mark').innerHTML = svgUse(ok ? 'check' : 'cross');
      $('#fb-title').textContent = ok ? 'Right!' : `Not quite. It goes in ${BIN_NAME[it.bin]}.`;
      $('#fb-why').textContent = it.why;
      nextBtn.firstElementChild.textContent = S.idx === S.list.length - 1 ? 'Finish practice' : 'Next';
      live.textContent = `${ok ? 'Right.' : 'Not quite. It goes in ' + BIN_NAME[it.bin] + '.'} ${it.why}`;
      nextBtn.focus({ preventScroll: true });
    } else {
      setTimeout(advance, reduced() ? 0 : 220);
    }
  }

  function advance() {
    S.idx++;
    if (S.idx < S.list.length) { showItem(); return; }
    if (S.phase === 'practice') {
      if (S.counted) experiment.track('practice_complete');
      show('bridge');
    } else finish();
  }
  nextBtn.addEventListener('click', advance);

  function finish() {
    const score = S.final.filter(a => a.ok).length;
    if (S.counted) {
      experiment.track('final_complete', score);
      if (score >= PASS_MARK) experiment.track('final_pass');
      experiment.flush();
    }
    show('results');
    renderResults(score);
  }

  function renderResults(score) {
    const pass = score >= PASS_MARK;
    const ring = $('#score-ring');
    ring.style.setProperty('--ring', pass ? 'var(--accent)' : 'var(--bin-trash)');
    $('#verdict').textContent = pass ? 'You passed.' : 'Not yet.';
    $('#verdict-sub').textContent = pass
      ? `You sorted ${score} of 10 right. 8 or more is a pass.`
      : `You sorted ${score} of 10 right. 8 or more is a pass, and every answer is below with its reason.`;
    $('#again-note').hidden = false;
    const mode = experiment.state().mode;   // only a live round is ever sent
    $('#again-note').textContent = mode !== 'live'
      ? `${mode === 'demo' ? 'Demo' : 'Offline'} mode: this round is not counted.`
      : S.counted ? 'Your first round is counted in the experiment. Replays are for fun and are not counted.' : 'Replays are for fun and are not counted.';
    $('#answers').innerHTML = S.final.map((a, i) => `
      <li class="${a.ok ? 'ok' : 'miss'}" style="--i:${i}">
        <div class="thumb" aria-hidden="true"></div>
        <div class="tile-body">
          <p class="tile-head"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${a.item.name}</span></p>
          <p class="meta">
            <span class="pill res-${a.ok ? 'ok' : 'miss'}">${svgUse(a.ok ? 'check' : 'cross')}${a.ok ? 'Right' : 'Missed'}</span>
            <span class="pill" style="--bc:${BIN_COLOR[a.item.bin]}"><i></i>Goes in ${BIN_NAME[a.item.bin]}</span>
            ${a.ok ? '' : `<span class="pill" style="--bc:${BIN_COLOR[a.picked]}"><i></i>You picked ${BIN_NAME[a.picked]}</span>`}
          </p>
          <p class="why">${a.item.why}</p>
        </div>
      </li>`).join('');
    addThumbnails([...$('#answers').children]);
    countUp(score, ring, pass);
    // shown on the games page; stays in this browser
    try { localStorage.setItem('tot_best_sort', String(Math.max(Number(localStorage.getItem('tot_best_sort')) || 0, score))); } catch (e) {}
  }

  // Item pictures arrive when they are ready; the tiles never wait for them.
  function addThumbnails(tiles) {
    if (!stage || !stage.thumbnails) return;
    try {
      stage.thumbnails(S.final.map(a => a.item.model)).then(urls => urls.forEach((url, i) => {
        if (!url || !tiles[i]) return;
        const img = new Image(); img.alt = ''; img.src = url;
        tiles[i].querySelector('.thumb').append(img);
      })).catch(() => {});
    } catch (e) {}
  }

  function countUp(score, ring, pass) {
    const num = $('#score-num');
    const set = v => { num.textContent = String(Math.round(v)); ring.style.setProperty('--pct', (v / 10 * 100).toFixed(1)); };
    if (reduced()) { set(score); return; }
    const t0 = performance.now(), dur = 900;
    let lastInt = -1;
    (function step(now) {
      const t = Math.min(1, (now - t0) / dur), v = score * (1 - Math.pow(1 - t, 3));
      if (Math.round(v) !== lastInt || t === 1) { lastInt = Math.round(v); set(v); }
      else ring.style.setProperty('--pct', (v / 10 * 100).toFixed(1));
      if (t < 1) requestAnimationFrame(step);
    })(t0);
    if (pass) confetti();
  }

  function confetti() {
    const box = $('#confetti'); box.innerHTML = '';
    const cols = ['var(--bin-recycle)', 'var(--bin-compost)', 'var(--bin-trash)', 'var(--bin-dropoff)', 'var(--sunflower)'];
    let s = 7; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 40; i++) {
      const el = document.createElement('i');
      if (i % 3 === 1) el.className = 'strip';
      el.style.cssText = `--x:${(r() * 100).toFixed(1)}%;--c:${cols[i % 5]};--dl:${(r() * 0.5).toFixed(2)}s;--r:${Math.round(r() * 540 - 270)}deg`;
      box.append(el);
    }
    setTimeout(() => { box.innerHTML = ''; }, 2600);
  }

  // ---- screens wiring
  async function startFlow() {
    S.locked = true;
    const t = setTimeout(() => show('loading'), 300);
    let variant = 'control';
    try { variant = await experiment.start(); } catch (e) { variant = 'control'; }
    clearTimeout(t);
    S.variant = variant;
    S.practice = []; S.final = [];
    // one counted round per browser. Read and written only in a live round, so demo and offline plays never mark it.
    const isLive = experiment.state().mode === 'live';
    const seen = () => { try { return isLive && localStorage.getItem('tot_sort_counted') !== null; } catch (e) { return false; } };
    if (!S.played && !seen()) {
      S.played = true; S.counted = true; experiment.track('game_start');
      if (isLive) { try { localStorage.setItem('tot_sort_counted', '1'); } catch (e) {} }
    } else S.counted = false;
    if (variant === 'control') show('guide'); else begin('practice');
  }
  $('#start-btn').addEventListener('click', startFlow);
  $('#guide-btn').addEventListener('click', () => begin('practice'));
  $('#bridge-btn').addEventListener('click', () => begin('final'));
  $('#again-btn').addEventListener('click', () => {
    S.counted = false; S.practice = []; S.final = [];
    if (S.variant === 'control') show('guide'); else begin('practice');
  });

  // keys 1 to 4
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || S.screen !== 'play') return;
    const i = '1234'.indexOf(e.key);
    if (i < 0 || e.key.length !== 1) return;
    const r = card.getBoundingClientRect();
    if (r.bottom < innerHeight * 0.15 || r.top > innerHeight * 0.85) return;
    e.preventDefault();
    answer(BINS[i].id);
  });

  show('start', { focus: false });
  window.__game = { state: S };
  return { state: S };
}
