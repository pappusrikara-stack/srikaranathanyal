// Bin or Not: 45 seconds, one item and one bin a turn. Yes or no.
import './links.js';
import { ITEMS, shuffle, chance, pickOne } from './items.js';
import {
  $, BIN_IDS, BIN_NAME, BIN_COLOR, icon, reduced, readBest, saveBest, createShell, countdown, createToast,
  countUp, showBest, missList
} from './arcade.js';
import { sfx } from './sfx.js';
import { enterPlay, exitPlay, playChrome, createFx, popText, shake, pulse, centreOf, BIN_HEX, GOLD } from './gameshell.js';

const SECONDS = 45;
const KEY = 'tot_best_binornot';
const RIGHT_MS = 300, WRONG_MS = 1600;

const card = $('#game-card');
const canvas = $('#game-canvas');
const stageBox = canvas.parentElement;
const shell = createShell(card);
const toast = createToast($('#toast'));
const live = $('#live');
const yesBtn = $('#yes-btn'), noBtn = $('#no-btn');

let stage = null;
const stageReady = import('./stage.js')
  .then(m => { stage = m.createStage(canvas, { startArt: false, pickable: false }); })
  .catch(err => {
    console.warn('3D game stage unavailable, using the plain card.', err && err.message);
    canvas.hidden = true; $('#fallback-item').hidden = false;
  });
const onStage = fn => { try { if (stage) fn(stage); } catch (e) {} };

let run = null, runId = 0, raf = 0;
const fx = createFx(card);
const timerEl = $('.timer');
const pause = playChrome($('.hud'), {
  active: () => !!run && (shell.screen === 'countdown' || shell.screen === 'play'),
  onRestart: () => start(),
  onResume: () => { if (run) run.last = 0; }
});

function startLine() {
  const b = readBest(KEY);
  $('#start-best').textContent = b === null ? 'Not played yet' : `Your best: ${b}`;
}

async function start() {
  const id = ++runId;
  cancelAnimationFrame(raf);
  enterPlay();
  run = { queue: shuffle(ITEMS), left: SECONDS * 1000, score: 0, streak: 0, misses: [], item: null, asked: null, open: false, paused: true, last: 0, wait: null, secs: SECONDS };
  timerEl.classList.remove('low');
  toast.hide();
  $('#score').textContent = '0';
  $('#best').textContent = String(readBest(KEY) ?? 0);
  $('#streak').hidden = true;
  drawClock();
  shell.show('countdown');
  await Promise.all([countdown($('#count'), { held: () => pause.isOpen, onStep: s => sfx.play(s === 'Go' ? 'pick' : 'tick') }), stageReady]);
  if (id !== runId) return;
  shell.show('play');
  onStage(s => s.setActive(true));
  run.paused = false;
  nextTurn();
  raf = requestAnimationFrame(tick);
}

function drawClock() {
  const secs = Math.ceil(run.left / 1000);
  $('#clock').textContent = `0:${String(secs).padStart(2, '0')}`;
  timerEl.classList.toggle('low', secs <= 10);
  if (secs !== run.secs) {
    run.secs = secs;
    if (secs <= 10 && secs > 0) { sfx.play('tick'); pulse(timerEl, 'beat', 400); }
  }
  // with reduced motion the bar steps once a second instead of sliding
  $('#timer-fill').style.transform = `scaleX(${(reduced() ? secs * 1000 : run.left) / (SECONDS * 1000)})`;
}

function tick(now) {
  if (!run || shell.screen !== 'play') return;
  // a hidden tab stops the frames, and the clamp keeps that gap off the clock
  const dt = run.last ? Math.min(250, now - run.last) : 0;
  run.last = now;
  if (pause.isOpen) { raf = requestAnimationFrame(tick); return; }
  // the wait before the next question runs on this loop too, so a pause holds it
  if (run.wait && (run.wait.left -= dt) <= 0) {
    const then = run.wait.then; run.wait = null; then();
    if (shell.screen !== 'play') return;
  }
  if (!run.paused) {
    run.left = Math.max(0, run.left - dt);
    drawClock();
    if (run.left === 0) { finish(); return; }
  }
  raf = requestAnimationFrame(tick);
}

function nextTurn() {
  const item = run.queue.pop();
  if (!item) { finish(); return; }
  run.item = item;
  run.asked = chance(0.5) ? item.bin : pickOne(BIN_IDS.filter(b => b !== item.bin));
  run.open = true;
  $('#item-name').textContent = item.name;
  $('#fallback-item').textContent = item.name;
  const pill = $('#ask-pill');
  pill.style.setProperty('--bc', BIN_COLOR[run.asked]);
  pill.innerHTML = `${icon(run.asked)}<span>${BIN_NAME[run.asked]}?</span>`;
  say(`${item.name}. Does it go in ${BIN_NAME[run.asked]}?`);
  onStage(s => { s.show(item.model); s.ask(run.asked); });
}

// the last result is read before the next question
let lastResult = '';
function say(question) { live.textContent = `${lastResult} ${question}`.trim(); lastResult = ''; }

function answer(yes) {
  if (!run || !run.open || shell.screen !== 'play' || pause.isOpen) return;
  run.open = false;
  const id = runId, item = run.item;
  const ok = yes === (run.asked === item.bin);
  onStage(s => s.sort(item.bin));            // it always flies to the bin it really belongs in
  const btn = yes ? yesBtn : noBtn;
  if (ok) {
    run.score++; run.streak++;
    const [x, y] = centreOf(btn);
    fx.burst(x, y - 20, [BIN_HEX[item.bin], GOLD, '#ffffff'], 16);
    popText(card, x, y - 60, '+1', 'big');
    sfx.play('right', { combo: run.streak - 1 });
    pulse($('#score').parentElement, 'bumped', 260);
    toast.show(true, 'Right!', '', 800);
    lastResult = 'Right!';
  } else {
    sfx.play('wrong'); shake(stageBox); pulse(card, 'flash', 320);
    run.streak = 0;
    run.misses.push(item);
    run.paused = true;                        // reading is free
    const title = `Not quite. It goes in ${BIN_NAME[item.bin]}.`;
    toast.show(false, title, item.why);
    live.textContent = `${title} ${item.why}`;
  }
  $('#score').textContent = String(run.score);
  const streak = $('#streak');
  streak.hidden = run.streak < 3;
  streak.textContent = `${run.streak} in a row`;
  run.wait = { left: ok ? RIGHT_MS : WRONG_MS, then: () => {
    if (id !== runId || shell.screen !== 'play') return;
    if (!ok) { toast.hide(); run.paused = false; }
    nextTurn();
  } };
}

function finish() {
  cancelAnimationFrame(raf);
  run.open = false;
  runId++;
  toast.hide();
  onStage(s => s.setActive(false));
  const result = saveBest(KEY, run.score);
  exitPlay(); pause.close(); fx.clear();
  sfx.play(result.isNew ? 'win' : 'lose');
  shell.show('results');
  $('#verdict-sub').textContent = `You got ${run.score} right in 45 seconds.`;
  countUp($('#score-ring'), $('#score-num'), run.score, 1);
  showBest($('#best-chip'), result);
  live.textContent = `Time! You got ${run.score} right in 45 seconds.`;
  missList($('#misses'), $('#no-misses'), run.misses);
}

$('#start-btn').addEventListener('click', start);
$('#again-btn').addEventListener('click', start);
yesBtn.addEventListener('click', () => answer(true));
noBtn.addEventListener('click', () => answer(false));

shell.keys((e, screen) => {
  if (screen !== 'play') return false;
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'n') { answer(false); return true; }
  if (k === 'arrowright' || k === 'y') { answer(true); return true; }
  return false;
});

// a sideways swipe on the stage answers too: left is No, right is Yes
let down = null;
stageBox.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
stageBox.addEventListener('pointerup', e => {
  if (!down || down.id !== e.pointerId) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  down = null;
  if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.4) answer(dx > 0);
});
stageBox.addEventListener('pointercancel', () => { down = null; });

startLine();
shell.show('start', { focus: false });
window.__game = { get run() { return run; }, get stage() { return stage; } };
