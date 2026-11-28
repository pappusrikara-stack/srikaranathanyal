// Belt Rush: items ride the belt to the right. Sort the front one before it falls off. Three hearts.
import './links.js';
import { ITEMS, shuffle } from './items.js';
import {
  $, BIN_IDS, BIN_NAME, BIN_COLOR, icon, reduced, readBest, saveBest, createShell, countdown, createToast,
  countUp, showBest, missList
} from './arcade.js';
import { sfx } from './sfx.js';
import { enterPlay, exitPlay, playChrome, createFx, popText, shake, pulse, centreOf, BIN_HEX, GOLD } from './gameshell.js';

const KEY = 'tot_best_rush';
const HEARTS = 3;
const PAUSE_S = 1.6;
const CALM_S = 5;                  // reduced motion: seconds to answer each item

const card = $('#game-card');
const canvas = $('#game-canvas');
const stageWrap = $('.stage-wrap');
const shell = createShell(card);
const toast = createToast($('#toast'));
const pickEl = $('#pick');
const live = $('#live');
const calmEl = $('#calm-count');

// the layout numbers and the stage need 3D; without it the game still plays on names alone
let L = null, stage = null;
const stageReady = Promise.all([import('./rush-layout.js'), import('./rush-stage.js')])
  .then(([layout, mod]) => { L = layout; stage = mod.createRushStage(canvas, { onPick: pick }); })
  .catch(err => {
    console.warn('3D belt unavailable, using the plain card.', err && err.message);
    canvas.hidden = true; $('#fallback-item').hidden = false;
  });
const PLAIN = { SPAWN_X: -4.4, END_X: 4.6, PICKUP_X: 0, SPEED: { start: 0.9, step: 0.04, max: 2.2 }, GAP: { start: 2.4, step: 0.05, min: 1.1 } };
const cfg = () => L || PLAIN;
const onStage = fn => { try { if (stage) fn(stage); } catch (e) { console.warn('belt stage:', e && e.message); } };

BIN_IDS.forEach((id, i) => {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.dataset.bin = id; btn.style.setProperty('--bc', BIN_COLOR[id]);
  btn.setAttribute('aria-keyshortcuts', String(i + 1));
  btn.innerHTML = `${icon(id)}<span>${BIN_NAME[id]}</span><kbd aria-hidden="true">${i + 1}</kbd>`;
  btn.addEventListener('click', () => pick(id));
  const peek = on => onStage(s => { if (!reduced()) s.peek(on ? id : null); });
  btn.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') peek(true); });
  btn.addEventListener('pointerleave', () => peek(false));
  pickEl.append(btn);
});

let run = null, runId = 0, raf = 0, last = 0;
const fx = createFx(card);
const pause = playChrome($('.hud'), {
  active: () => !!run && (shell.screen === 'countdown' || shell.screen === 'play') && run.hearts > 0,
  onRestart: () => start(),
  onResume: () => { last = 0; }
});

function startLine() {
  const b = readBest(KEY);
  $('#start-best').textContent = b === null ? 'Not played yet' : `Your best: ${b}`;
}

function drawHearts() {
  const el = $('#hearts');
  [...el.querySelectorAll('svg')].forEach((s, i) => s.classList.toggle('lost', i >= run.hearts));
  $('#hearts-text').textContent = `${run.hearts} ${run.hearts === 1 ? 'heart' : 'hearts'} left`;
}

// the item closest to the end
const front = () => run.belt[0] || null;

function showFront() {
  const f = front();
  const id = f ? f.def.id : '';
  if (id === run.frontId) return;
  run.frontId = id;
  if (f) $('#next-name').textContent = f.def.name;
  $('.next-up').style.visibility = f ? '' : 'hidden';        // nothing on the belt, nothing to announce
  $('#fallback-item').textContent = f ? f.def.name : '';
  if (f) say(`Next up: ${f.def.name}.`);
}
let pending = '';
function say(text) { live.textContent = `${pending} ${text}`.trim(); pending = ''; }

function nextDef() {
  if (!run.queue.length) {
    const riding = new Set(run.belt.map(b => b.def.id));
    run.queue = shuffle(ITEMS.filter(i => !riding.has(i.id)));
  }
  return run.queue.pop();
}

function spawn(x) {
  const def = nextDef();
  const entry = { def, x, h: null };
  onStage(s => { entry.h = s.add(def.model, x); });
  run.belt.push(entry);
  run.since = 0;
}

async function start() {
  const id = ++runId;
  cancelAnimationFrame(raf);
  onStage(s => s.clear());
  const calm = reduced();
  enterPlay();
  run = {
    calm, queue: shuffle(ITEMS), belt: [], speed: 0, gap: 0, since: 0, travel: 0, wait: CALM_S,
    score: 0, streak: 0, longest: 0, hearts: HEARTS, misses: [], pause: 0, frontId: null, sorts: 0
  };
  toast.hide();
  calmEl.hidden = true;
  $('#score').textContent = '0';
  $('#best').textContent = String(readBest(KEY) ?? 0);
  $('#next-name').textContent = '...';
  drawHearts();
  shell.show('countdown');
  await Promise.all([countdown($('#count'), { held: () => pause.isOpen, onStep: s => sfx.play(s === 'Go' ? 'pick' : 'tick') }), stageReady]);
  if (id !== runId) return;
  run.speed = cfg().SPEED.start;
  run.gap = cfg().GAP.start;
  shell.show('play');
  spawn(run.calm ? cfg().PICKUP_X : cfg().SPAWN_X);
  if (run.calm) beginWait();
  onStage(s => { s.render(); if (front()) s.mark(front().h); });
  showFront();
  last = 0;
  raf = requestAnimationFrame(frame);
}

function beginWait() {
  run.wait = CALM_S;
  calmEl.hidden = false;
  calmEl.textContent = String(CALM_S);
}

function pick(binId) {
  if (!run || shell.screen !== 'play' || run.pause > 0 || run.hearts <= 0 || pause.isOpen) return;
  const f = front();
  if (!f) return;
  run.belt.shift();
  const i = BIN_IDS.indexOf(binId);
  onStage(s => { if (f.h) { if (run.calm) s.remove(f.h); else s.fly(f.h, i); } });
  if (binId === f.def.bin) {
    run.score++; run.streak++; run.sorts++;
    run.longest = Math.max(run.longest, run.streak);
    run.speed = Math.min(cfg().SPEED.max, run.speed + cfg().SPEED.step);
    run.gap = Math.max(cfg().GAP.min, run.gap - cfg().GAP.step);
    $('#score').textContent = String(run.score);
    const [x, y] = centreOf(pickEl.children[i]);
    fx.burst(x, y - 30, [BIN_HEX[binId], GOLD, '#ffffff'], 16);
    sfx.play('right', { combo: run.streak - 1 });
    pulse(pickEl.children[i], 'gulp', 320);
    if (run.streak === 5 || run.streak === 10) popText(card, innerWidth / 2, innerHeight * 0.32, `${run.streak} in a row!`, 'cheer');
    toast.show(true, 'Right!', '', 800);
    pending = 'Right!';
    plusOne(i);
    if (run.calm) afterCalm();
  } else {
    lose(f.def, `Not quite. It goes in ${BIN_NAME[f.def.bin]}.`);
  }
  showFront();
  onStage(s => { s.mark(front() && front().h); if (run.calm) { s.step(0); s.render(); } });
}

function lose(def, title) {
  run.hearts--; run.streak = 0;
  run.misses.push(def);
  sfx.play('wrong'); shake(stageWrap); pulse(card, 'flash', 320);
  drawHearts();
  pulse($('#hearts'), 'hit', 500);
  toast.show(false, title, def.why);
  live.textContent = `${title} ${def.why} ${run.hearts} ${run.hearts === 1 ? 'heart' : 'hearts'} left.`;
  run.pause = PAUSE_S;
  if (run.calm) calmEl.hidden = true;
}

// reduced motion: the next item simply appears
function afterCalm() {
  spawn(cfg().PICKUP_X);
  beginWait();
}

function plusOne(i) {
  if (run.calm || !stage) return;
  const at = stage.above(i);
  const el = document.createElement('b');
  el.className = 'plus-one'; el.textContent = '+1'; el.setAttribute('aria-hidden', 'true');
  el.style.left = `${at.x}px`; el.style.top = `${at.y}px`;
  stageWrap.append(el);
  setTimeout(() => el.remove(), 900);
}

function update(dt) {
  if (run.pause > 0) {
    run.pause -= dt;
    if (run.pause > 0) return;
    run.pause = 0;
    toast.hide();
    if (run.hearts <= 0) { finish(); return; }
    if (run.calm) { afterCalm(); showFront(); onStage(s => { s.mark(front().h); s.render(); }); }
    return;
  }
  if (run.calm) {
    run.wait -= dt;
    const n = String(Math.max(1, Math.ceil(run.wait)));
    if (calmEl.textContent !== n) calmEl.textContent = n;
    if (run.wait <= 0) missed();
    return;
  }
  run.travel += run.speed * dt;
  run.since += dt;
  onStage(s => s.setBelt(run.travel));
  for (const e of run.belt) {
    e.x += run.speed * dt;
    onStage(s => e.h && s.move(e.h, e.x));
  }
  if (!run.belt.length || run.since >= run.gap) spawn(cfg().SPAWN_X);
  if (front() && front().x >= cfg().END_X) missed();
}

function missed() {
  const f = run.belt.shift();
  if (!f) return;
  onStage(s => { if (f.h) { if (run.calm) { s.remove(f.h); s.render(); } else s.fall(f.h); } });
  lose(f.def, `Missed: ${f.def.name}. It goes in ${BIN_NAME[f.def.bin]}.`);
}

function frame(now) {
  if (!run || shell.screen !== 'play') return;
  // a hidden tab stops the frames, and the clamp stops the belt jumping when it comes back
  const ms = last ? now - last : 16.7;
  last = now;
  const dt = Math.min(0.1, ms / 1000);
  if (pause.isOpen) { last = 0; raf = requestAnimationFrame(frame); return; }
  update(dt);
  if (shell.screen !== 'play') return;
  showFront();
  onStage(s => {
    s.mark(front() && front().h);
    if (!run.calm) { s.step(dt); s.render(); s.sample(ms); }
  });
  raf = requestAnimationFrame(frame);
}

function finish() {
  cancelAnimationFrame(raf);
  runId++;
  toast.hide();
  calmEl.hidden = true;
  onStage(s => s.clear());
  const result = saveBest(KEY, run.score);
  exitPlay(); pause.close(); fx.clear();
  sfx.play(result.isNew ? 'win' : 'lose');
  shell.show('results');
  $('#verdict-sub').textContent = `You sorted ${run.score} right.`;
  $('#streak-line').textContent = `Longest streak: ${run.longest}`;
  countUp($('#score-ring'), $('#score-num'), run.score, 1);
  showBest($('#best-chip'), result);
  live.textContent = `Belt stopped. You sorted ${run.score} right.`;
  missList($('#misses'), $('#no-misses'), run.misses);
}

$('#start-btn').addEventListener('click', start);
$('#again-btn').addEventListener('click', start);
shell.keys((e, screen) => {
  if (screen !== 'play') return false;
  const i = '1234'.indexOf(e.key);
  if (i < 0 || e.key.length !== 1) return false;
  pick(BIN_IDS[i]);
  return true;
});

startLine();
shell.show('start', { focus: false });
window.__game = { get run() { return run; }, get stage() { return stage; }, pick };
