// "Can you sort it?" The only page that loads the experiment.
import './links.js';
import * as experiment from './experiment.js';
import { initGame } from './game.js';
import { sfx } from './sfx.js';

// The look and the sounds are the same for both versions, and none of this reads an answer.
function dressUp() {
  const card = document.getElementById('game-card');
  const mute = document.createElement('button');
  mute.type = 'button'; mute.className = 'ground sort-mute';
  card.append(mute);
  sfx.bindButton(mute);

  // full screen from the moment a round starts until the results
  const FULL = ['loading', 'guide', 'play', 'bridge'];
  let was = false;
  const fit = () => {
    const on = FULL.includes(card.dataset.phase);
    if (on === was) return;
    was = on;
    document.documentElement.classList.toggle('playing', on);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  new MutationObserver(fit).observe(card, { attributes: true, attributeFilter: ['data-phase'] });

  // one and the same tap for every bin and every button
  const TAPS = '.pick button, #start-btn, #guide-btn, #bridge-btn, #fb-next, #again-btn';
  document.addEventListener('click', e => { if (e.target instanceof Element && e.target.closest(TAPS)) sfx.play('tap'); }, true);
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key.toLowerCase() === 'm') sfx.toggle();
    else if (card.dataset.phase === 'play' && e.key.length === 1 && '1234'.includes(e.key)) sfx.play('tap');
  }, true);
}

experiment.onChange(st => {
  const chip = document.getElementById('mode-chip');
  chip.hidden = !st.chip;
  chip.textContent = st.chip;
});

initGame();
dressUp();
