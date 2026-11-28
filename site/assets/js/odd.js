// Odd One Out: eight rounds, no timer. Three items share a bin and one does not.
import './links.js';
import { ITEMS, shuffle, pickOne } from './items.js';
import {
  $, BIN_IDS, BIN_NAME, BIN_COLOR, icon, readBest, saveBest, createShell, countUp, showBest,
  missList, pictures, addPicture
} from './arcade.js';
import { sfx } from './sfx.js';
import { enterPlay, exitPlay, playChrome, createFx, popText, shake, pulse, centreOf, GOLD } from './gameshell.js';

const ROUNDS = 8;
const KEY = 'tot_best_odd';
const lcFirst = t => (t[1] && t[1] === t[1].toUpperCase() && t[1] !== t[1].toLowerCase() ? t : t.charAt(0).toLowerCase() + t.slice(1));

const card = $('#game-card');
const shell = createShell(card);
const grid = $('#cards');
const verdict = $('#odd-verdict');
const why = $('#odd-why');
const nextBtn = $('#next-btn');
const live = $('#live');

// Eight rounds. Each bin is the majority twice. Majority items come from three different families,
// and no item appears twice in a run.
export function buildRun() {
  const used = new Set();
  return shuffle([...BIN_IDS, ...BIN_IDS]).map(major => {
    const families = new Set();
    const picks = [];
    const take = pool => {
      const it = shuffle(pool).find(x => !used.has(x.id) && !families.has(x.family));
      used.add(it.id); families.add(it.family); picks.push(it);
      return it;
    };
    for (let i = 0; i < 3; i++) take(ITEMS.filter(x => x.bin === major));
    const other = pickOne(BIN_IDS.filter(b => b !== major));
    const odd = take(ITEMS.filter(x => x.bin === other));
    return { major, odd, items: shuffle(picks) };
  });
}

let run = null;
let ready = null;
const fx = createFx(card);
const pause = playChrome($('.hud'), { active: () => !!run && shell.screen === 'play', onRestart: () => start() });

// the next run is built ahead of time, so its first pictures are drawn while the rules are being read
function prepare() {
  ready = buildRun();
  pictures(ready[0].items.map(it => it.model));
}

function startLine() {
  const b = readBest(KEY);
  $('#start-best').textContent = b === null ? 'Not played yet' : `Your best: ${b}`;
}

function start() {
  const rounds = ready || buildRun();
  ready = null;
  run = { rounds, idx: 0, score: 0, misses: [], picked: true };
  $('#best').textContent = String(readBest(KEY) ?? 0);
  $('#score').textContent = '0';
  enterPlay();
  showRound();
  shell.show('play');          // filled first, so the page is tall enough to bring the card to the top
}

function showRound() {
  const round = run.rounds[run.idx];
  run.picked = false;
  $('#round').textContent = `${run.idx + 1} of ${ROUNDS}`;
  verdict.textContent = ''; why.textContent = '';
  $('#odd-after').dataset.state = 'idle';
  nextBtn.disabled = true;
  grid.replaceChildren(...round.items.map((it, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ocard';
    b.setAttribute('aria-keyshortcuts', String(i + 1));
    b.setAttribute('aria-label', `${i + 1}. ${it.name}`);
    b.innerHTML = `
      <span class="flip">
        <span class="face front">
          <span class="well"></span><span class="oname">${it.name}</span><kbd aria-hidden="true">${i + 1}</kbd>
        </span>
        <span class="face back" aria-hidden="true">
          <span class="well"></span><span class="oname">${it.name}</span>
          <span class="pill" style="--bc:${BIN_COLOR[it.bin]}">${icon(it.bin)}${BIN_NAME[it.bin]}</span>
          <span class="otag"></span>
        </span>
      </span>`;
    b.addEventListener('click', () => pick(i));
    return b;
  }));
  live.textContent = `Round ${run.idx + 1} of ${ROUNDS}. ${round.items.map((it, i) => `${i + 1}, ${it.name}`).join('. ')}.`;
  const cards = [...grid.children];
  pictures(round.items.map(it => it.model)).then(urls => {
    grid.classList.toggle('no-pictures', !urls.length);     // 3D unavailable: names on a plain well
    urls.forEach((u, i) => cards[i].querySelectorAll('.well').forEach(w => addPicture(w, u)));
  });
  // the next round's pictures are drawn while this one is being read
  const next = run.rounds[run.idx + 1];
  if (next) {
    const later = () => pictures(next.items.map(it => it.model));
    setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(later, { timeout: 1500 }) : later()), 500);
  }
}

function pick(i) {
  if (!run || run.picked || shell.screen !== 'play' || pause.isOpen) return;
  run.picked = true;
  const round = run.rounds[run.idx];
  const chosen = round.items[i];
  const ok = chosen === round.odd;
  if (ok) run.score++; else run.misses.push(round.odd);
  $('#score').textContent = String(run.score);
  if (ok) {
    const [x, y] = centreOf(grid.children[i]);
    fx.burst(x, y, [GOLD, '#38d67a', '#ffffff', '#3f7bff'], 22);
    popText(card, x, y - 70, '+1', 'big');
    sfx.play('right', { combo: run.score - 1 });
  } else { sfx.play('wrong'); shake(grid); pulse(card, 'flash', 320); }
  [...grid.children].forEach((c, n) => {
    const it = round.items[n];
    c.classList.add('flipped');
    c.classList.toggle('is-odd', it === round.odd);
    c.classList.toggle('is-picked', n === i);
    c.setAttribute('aria-disabled', 'true');
    const tags = [];
    if (it === round.odd) tags.push('<b class="tag">Odd one out</b>');
    if (n === i) tags.push(`<b class="mark ${ok ? 'ok' : 'no'}">${icon(ok ? 'check' : 'cross')}Your pick</b>`);
    c.querySelector('.otag').innerHTML = tags.join('');
    c.setAttribute('aria-label', `${it.name}. Goes in ${BIN_NAME[it.bin]}.${it === round.odd ? ' Odd one out.' : ''}${n === i ? ' Your pick.' : ''}`);
  });
  verdict.textContent = ok ? `Yes. The others all go in ${BIN_NAME[round.major]}.` : `Not this time. The odd one is the ${lcFirst(round.odd.name)}.`;
  why.textContent = round.odd.why;
  $('#odd-mark').innerHTML = icon(ok ? 'check' : 'cross');
  $('#odd-after').dataset.state = ok ? 'right' : 'wrong';
  nextBtn.firstElementChild.textContent = run.idx === ROUNDS - 1 ? 'See my score' : 'Next';
  nextBtn.disabled = false;
  nextBtn.focus({ preventScroll: true });
  live.textContent = `${verdict.textContent} ${round.odd.why}`;
}

function next() {
  if (!run || !run.picked || shell.screen !== 'play' || pause.isOpen) return;
  sfx.play('tap');
  run.idx++;
  if (run.idx < ROUNDS) {
    showRound();
    $('#odd-prompt').focus({ preventScroll: true });
    return;
  }
  finish();
}

function finish() {
  const result = saveBest(KEY, run.score);
  exitPlay(); pause.close(); fx.clear();
  sfx.play(run.score >= ROUNDS / 2 ? 'win' : 'lose');
  shell.show('results');
  $('#verdict').textContent = `${run.score} out of ${ROUNDS}.`;
  $('#verdict-sub').textContent = run.score === ROUNDS ? 'Perfect round.' : 'Here is what tripped you up.';
  countUp($('#score-ring'), $('#score-num'), run.score, run.score / ROUNDS);
  showBest($('#best-chip'), result);
  prepare();
  live.textContent = `${run.score} out of ${ROUNDS}.`;
  missList($('#misses'), $('#no-misses'), run.misses);
}

$('#start-btn').addEventListener('click', start);
$('#again-btn').addEventListener('click', start);
nextBtn.addEventListener('click', next);

shell.keys((e, screen) => {
  if (screen !== 'play') return false;
  const i = '1234'.indexOf(e.key);
  if (i >= 0 && e.key.length === 1) { pick(i); return true; }
  // on a focused button or link, Enter already does its own job
  if (e.key === 'Enter' && run && run.picked && !e.target.closest('button, a')) { next(); return true; }
  return false;
});

startLine();
prepare();
shell.show('start', { focus: false });
window.__game = { get run() { return run; } };
