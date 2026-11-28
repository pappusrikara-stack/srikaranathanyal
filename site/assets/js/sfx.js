// Small synthesised sound effects. No audio files. This file imports nothing.
const KEY = 'tot_mute';
let ctx = null, master = null, noiseBuf = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch (e) {}
const buttons = new Set();

function wake() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.45; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch (e) {}
}
// the context is only made once the player has done something, so there are no autoplay warnings
for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, { capture: true, passive: true });

function envelope(t, dur, gain, dest) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest || master);
  return g;
}
function filter(type, freq, to, t, dur) {
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.connect(master);
  return f;
}
function tone(type, from, dur, gain, { to = 0, at = 0, lowpass = 0 } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(from, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(envelope(t, dur, gain, lowpass ? filter('lowpass', lowpass, 0, t, dur) : master));
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, gain, type, freq, { to = 0, at = 0 } = {}) {
  const t = ctx.currentTime + at;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = filter(type, freq, to, t, dur);
  f.disconnect(); f.connect(envelope(t, dur, gain));
  s.connect(f); s.start(t); s.stop(t + dur + 0.02);
}

const SOUNDS = {
  tap: () => tone('sine', 660, 0.04, 0.25),
  pick: () => tone('triangle', 520, 0.07, 0.3, { to: 780 }),
  whoosh: () => noise(0.22, 0.18, 'bandpass', 900, { to: 2400 }),
  lid: () => tone('square', 180, 0.03, 0.15, { lowpass: 900 }),
  thunk: () => { tone('sine', 140, 0.12, 0.45, { to: 70 }); noise(0.06, 0.2, 'lowpass', 400); },
  right: ({ combo = 0 } = {}) => {
    const k = Math.pow(2, Math.min(combo, 8) / 12);
    tone('triangle', 784 * k, 0.09, 0.3); tone('triangle', 1047 * k, 0.14, 0.3, { at: 0.07 });
  },
  wrong: () => tone('square', 196, 0.22, 0.2, { to: 110, lowpass: 1200 }),
  drop: () => { noise(0.16, 0.35, 'lowpass', 300); tone('sine', 90, 0.18, 0.5, { to: 50 }); },
  tick: () => tone('sine', 1200, 0.025, 0.12),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, i === 3 ? 0.3 : 0.14, 0.32, { at: i * 0.09 })),
  lose: () => [392, 330, 262].forEach((f, i) => tone('triangle', f, i === 2 ? 0.34 : 0.18, 0.3, { at: i * 0.14 })),
  star: () => { tone('sine', 1319, 0.25, 0.25); tone('sine', 1976, 0.25, 0.12); }
};

function paint() {
  for (const b of buttons) {
    b.setAttribute('aria-pressed', String(muted));
    b.classList.toggle('is-muted', muted);
    b.title = muted ? 'Sound is off (M)' : 'Sound is on (M)';
  }
}
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12.5 5v14l-5-4.5H4z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path class="on" d="M16 9a4.5 4.5 0 0 1 0 6M18.6 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="off" d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';

export const sfx = {
  play(name, opts) {
    if (muted || !ctx || ctx.state !== 'running' || !SOUNDS[name]) return;
    try { SOUNDS[name](opts); } catch (e) {}
  },
  muted: () => muted,
  setMuted(b) {
    muted = !!b;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) {}
    paint();
  },
  toggle() { sfx.setMuted(!muted); if (!muted) { wake(); sfx.play('tap'); } },
  bindButton(el) {
    el.innerHTML = ICON;
    el.setAttribute('aria-label', 'Mute sound');
    buttons.add(el);
    el.addEventListener('click', () => sfx.toggle());
    paint();
  }
};
