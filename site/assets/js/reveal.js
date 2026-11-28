// Entrances (children arrive in sequence, then the stagger is retired) and pausing in hidden tabs.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function initReveals() {
  const reveals = [...document.querySelectorAll('.reveal')];
  reveals.forEach(c => [...c.querySelectorAll('.rv')].forEach((el, i) => el.style.setProperty('--i', i)));
  const settle = c => {
    c.classList.add('in');
    setTimeout(() => c.classList.add('done'), 950 + c.querySelectorAll('.rv').length * 95);
  };
  const io = new IntersectionObserver((es, o) => {
    es.forEach(e => { if (e.isIntersecting) { settle(e.target); o.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  reveals.forEach(c => io.observe(c));
  // reduced motion, honored live in both directions
  const pin = () => reveals.forEach(c => c.classList.add('in', 'done'));
  if (reduced.matches) pin();
  reduced.addEventListener('change', e => { if (e.matches) pin(); });
  document.addEventListener('visibilitychange', () => document.body.classList.toggle('paused', document.hidden));
}
