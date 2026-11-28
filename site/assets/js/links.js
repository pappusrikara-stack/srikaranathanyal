// The ?coach= setting travels with the player. experiment.js reads it from the address bar, so a link
// that dropped it would turn a demo player into a counted one. Every page imports this file.
const coach = new URLSearchParams(location.search).get('coach');   // the raw value, valid or not

// Use for any navigation done from a script.
export function withQuery(url) {
  const u = new URL(url, location.href);
  if (coach !== null && u.origin === location.origin) u.searchParams.set('coach', coach);
  return u.href;
}

function carry(a) {
  const href = a.getAttribute('href');
  if (coach === null || href === null) return;
  const u = new URL(href, location.href);
  if (u.origin !== location.origin) return;
  const next = withQuery(href);
  if (a.href !== next) a.setAttribute('href', next);
}

export function carryLinks(root = document) {
  root.querySelectorAll('a[href]').forEach(carry);
}

carryLinks(document);
// links made later are caught just before they are followed
for (const type of ['click', 'auxclick', 'contextmenu']) {
  document.addEventListener(type, e => {
    const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (a) carry(a);
  }, true);
}
