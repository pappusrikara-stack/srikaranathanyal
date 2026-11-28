// Home page behavior: entrances, nav, FAQ and the lazy hero. This page never loads the experiment.
import './links.js';
import { initReveals } from './reveal.js';

const html = document.documentElement;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

initReveals();

// ---------- nav: mark the section in view
const navLinks = $$('.links a');
const secIO = new IntersectionObserver(es => {
  es.forEach(e => {
    if (!e.isIntersecting) return;
    navLinks.forEach(a => { a.removeAttribute('aria-current'); if (a.hash === '#' + e.target.id) a.setAttribute('aria-current', 'true'); });
  });
}, { rootMargin: '-45% 0px -50% 0px' });
['hero', 'faq'].forEach(id => secIO.observe(document.getElementById(id)));

// ---------- FAQ
$$('.acc button').forEach(b => b.addEventListener('click', () => {
  const open = b.getAttribute('aria-expanded') === 'true';
  b.setAttribute('aria-expanded', String(!open));
  b.closest('.item').classList.toggle('open', !open);
}));

// ---------- the 3D hero loads lazily so a failed CDN never breaks the page
import('./hero.js').then(m => {
  window.__hero = m.initHero();
}).catch(err => {
  console.warn('3D hero unavailable, showing the static hero.', err && err.message);
  html.classList.add('no-3d');
});
