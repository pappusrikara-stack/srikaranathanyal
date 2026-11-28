// Flagsmith experiment wiring. Everything is wrapped so the game always works, even offline.
import { FLAGSMITH_CLIENT_KEY, FLAG, SDK_URL, TIMEOUT_MS, VISITOR_KEY, PASS_MARK, VERSIONS } from './config.js';

const listeners = new Set();
const history = [];
let mode = 'pending';          // pending | demo | offline | live
let variant = null;
let sdk = null;
let startPromise = null;

function log(...a) {
  history.push(a.join(' '));
  console.log('[experiment]', ...a);
}

function makeVisitorId() {
  const bytes = new Uint8Array(8);
  (window.crypto || window.msCrypto).getRandomValues(bytes);
  return 'v_' + [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}

function readVisitorId() {
  let id = null;
  try { id = localStorage.getItem(VISITOR_KEY); } catch (e) { /* storage blocked */ }
  if (!/^v_[0-9a-f]{16}$/.test(id || '')) {
    id = makeVisitorId();
    try { localStorage.setItem(VISITOR_KEY, id); } catch (e) { /* keep it in memory */ }
    log('created visitor id', id);
  } else log('found visitor id', id);
  return id;
}

export const visitorId = readVisitorId();

const forced = (() => {
  try {
    const v = new URLSearchParams(location.search).get('coach');
    return v === 'control' || v === 'instant_feedback' ? v : null;
  } catch (e) { return null; }
})();

if (forced) { mode = 'demo'; variant = forced; log('demo override', forced, '(nothing is sent)'); }
else if (!FLAGSMITH_CLIENT_KEY) { mode = 'offline'; variant = 'control'; log('no client key, offline mode on control (nothing is sent)'); }

function emit() { listeners.forEach(fn => { try { fn(state()); } catch (e) { /* a listener must never break the game */ } }); }
export function state() {
  return {
    mode, variant, visitorId,
    label: variant ? VERSIONS[variant].label : null,
    chip: mode === 'demo' ? 'Demo mode, not counted' : mode === 'offline' ? 'Offline mode, not counted' : ''
  };
}
export function onChange(fn) { listeners.add(fn); fn(state()); return () => listeners.delete(fn); }

const withTimeout = (p, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('timed out after ' + ms + 'ms')), ms);
  p.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
});

function goOffline(reason) {
  mode = 'offline'; variant = 'control';
  log('falling back to offline mode on control:', reason);
}

// Called when the player presses Start. This is the exposure point.
export function start() {
  if (startPromise) return startPromise;
  startPromise = (async () => {
    if (mode === 'demo' || mode === 'offline') { emit(); return variant; }
    try {
      const res = await withTimeout((async () => {
        const mod = await import(SDK_URL);
        const flagsmith = mod.default || mod.flagsmith;
        await flagsmith.init({ environmentID: FLAGSMITH_CLIENT_KEY, enableEvents: true });
        await flagsmith.identify(visitorId);
        const flag = flagsmith.getExperimentFlag(FLAG);
        return { flagsmith, flag };
      })(), TIMEOUT_MS);
      sdk = res.flagsmith;
      const raw = res.flag ? String(res.flag.value) : '';
      variant = raw === 'instant_feedback' ? 'instant_feedback' : 'control';
      mode = 'live';
      log('exposure for', FLAG, '=', raw || '(none)', '-> using', variant);
      window.addEventListener('pagehide', () => flush());
    } catch (e) {
      goOffline(e && e.message ? e.message : String(e));
    }
    emit();
    return variant;
  })();
  return startPromise;
}

export function track(name, value) {
  if (mode !== 'live' || !sdk) { log('skip', name, '(' + mode + ' mode)'); return; }
  try {
    if (value === undefined) sdk.trackEvent(name); else sdk.trackEvent(name, { value });
    log('event', name, value === undefined ? '' : value);
  } catch (e) { log('event failed', name, e && e.message); }
}

export async function flush() {
  if (mode !== 'live' || !sdk) return;
  try { await withTimeout(sdk.flushEvents(), TIMEOUT_MS); log('flushed'); }
  catch (e) { log('flush failed', e && e.message); }
}

export const EVENTS = { start: 'game_start', practice: 'practice_complete', final: 'final_complete', pass: 'final_pass' };
export { PASS_MARK };
export const debugLog = history;
