// Pile Up progress, kept in this browser only. Imports nothing.
const KEY = 'tot_pile_v1';

export function loadPile() {
  const out = { levels: {}, daily: null };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    for (const [n, v] of Object.entries((raw && raw.levels) || {})) {
      out.levels[n] = { stars: Math.max(0, Math.min(3, Number(v.stars) || 0)), best: Math.max(0, Number(v.best) || 0) };
    }
    if (raw && raw.daily && typeof raw.daily.date === 'string') out.daily = { date: raw.daily.date, best: Number(raw.daily.best) || 0 };
  } catch (e) {}
  return out;
}
export function savePile(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
}
export const starsOf = (data, n) => (data.levels[n] ? data.levels[n].stars : 0);
export const totalStars = data => Object.values(data.levels).reduce((s, l) => s + l.stars, 0);
export const isOpen = (data, n) => n === 1 || starsOf(data, n - 1) > 0;
// the first open level that does not have three stars yet
export function currentLevel(data, count = 10) {
  for (let n = 1; n <= count; n++) if (isOpen(data, n) && starsOf(data, n) < 3) return n;
  return count;
}
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
