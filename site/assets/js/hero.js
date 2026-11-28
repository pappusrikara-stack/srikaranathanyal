// The scroll journey through the Sorting Yard. Every pose, lid and camera move is a pure function of
// eased progress, so scrolling up reverses it exactly. The one exception is the idle turn up in the sky.
import * as THREE from 'three';
import {
  makeRenderer, addLightRig, setShadowSize, makeSkyDome, makeCloudSprite, makeGlare, puffTexture,
  blobShadow, placeBlob, aoDecal, fontsReady, clamp, lerp, smooth, easeInOut, rng
} from './world.js';
import { MODELS, BIN, makeBin, makeBelt, makeIsland, makeProps } from './models.js';
import {
  BIN_KIND, BIN_X, BIN_Z, BELT, ISLAND, V, posCurve, tgtCurve, progressToU, prepareItems, poseItem, binMotion
} from './hero-motion.js';

// The five static-hero gates. These strings match the CSS media query character for character.
export const GATES = [
  '(max-width: 720px)',
  '(orientation: portrait) and (max-width: 1024px)',
  '(orientation: portrait) and (pointer: coarse)',
  '(orientation: landscape) and (pointer: coarse) and (max-height: 560px)',
  '(prefers-reduced-motion: reduce)'
];

const IDLE_LIMIT = 0.28;
const OFFSET_X = [[0, 0.17], [0.4, 0.19], [0.52, 0.228], [0.72, 0.228], [0.8, 0.212], [1, 0.21]];   // how far right the action sits

function piecewise(table, p) {
  for (let i = 0; i < table.length - 1; i++) if (p <= table[i + 1][0]) return lerp(table[i][1], table[i + 1][1], easeInOut(clamp((p - table[i][0]) / (table[i + 1][0] - table[i][0]))));
  return table[table.length - 1][1];
}

// ---------- clouds: [x, y, z, width, seed, opacity]
const HIGH_CLOUDS = [
  [10.5, 21.6, -10, 9, 1, 1], [15, 17.3, -12, 11.5, 2, 0.95], [3.4, 23.6, -13, 8.5, 3, 0.95],
  [-12.5, 25.2, -13, 10, 2, 0.9], [8.6, 15.2, -9, 7.5, 3, 0.9], [20, 23, -8, 12, 1, 0.9]
];
const SEA_CLOUDS = [
  [-21, 10.2, -12, 15, 1], [-12.5, 9.6, -17, 15, 2], [4.5, 9.7, -17, 15, 1], [13, 10.6, -12, 14, 2], [22, 9.8, -15, 16, 3],
  [-17, 11.1, -4, 14, 3], [-9, 9.9, -7, 12, 1], [0.5, 10.3, -4, 11, 2], [8.5, 10.9, -6, 12, 3], [17, 9.9, -2, 14, 1],
  [-5.5, 9.9, -5, 10, 3], [5.5, 9.4, -7, 11, 1], [12.5, 11.2, 5, 11, 2], [2.2, 9.6, -9, 12, 2],
  // three that sweep past the lens on the way down, kept to the right of the captions
  [8.6, 12.2, 8.5, 7, 3], [7.4, 9.9, 9.8, 6, 1], [11.5, 10.6, 8, 8, 2]
];
const LOW_CLOUDS = [
  [-12.5, -2.4, -7, 11, 2, 0.95], [11.4, -3.2, -2, 8.5, 1, 0.95], [7.2, -6.2, 3, 9, 2, 0.9],
  [13.5, 1.6, -12, 11, 3, 0.9], [-17, 2.2, -18, 13, 1, 0.8], [2, -3.8, -13, 15, 1, 0.9], [8.2, 4.9, -17, 9.5, 2, 0.92]
];

// Split headline text into words, with seeded offsets so every load matches.
function splitText(el, rand, spread, copies = 1) {
  const full = el.textContent.trim().replace(/\s+/g, ' ');
  const proto = document.createElement('span');
  const words = [];
  const walk = (node, em) => {
    node.childNodes.forEach(n => {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach(tok => {
          if (!tok) return;
          if (/^\s+$/.test(tok)) proto.append(' ');
          else { const w = document.createElement('span'); w.className = 'w' + (em ? ' em' : ''); w.textContent = tok; words.push(w); proto.append(w); }
        });
      } else walk(n, em || n.tagName === 'EM');
    });
  };
  walk(el, false);
  words.forEach((w, i) => w.style.setProperty('--th', (copies > 1 ? 0 : (i / words.length) * spread + rand() * 0.06).toFixed(3)));
  const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = full;
  el.textContent = '';
  el.append(sr);
  for (let c = 0; c < copies; c++) {
    const v = c === 0 ? proto : proto.cloneNode(true);
    v.className = 'vis' + (copies > 1 ? (c === 0 ? ' sharp' : ' soft') : '');
    v.setAttribute('aria-hidden', 'true');
    el.append(v);
  }
}

export function initHero() {
  const root = document.getElementById('hero');
  const stage = root.querySelector('.stage');
  const holder = root.querySelector('.canvas-wrap');
  const canvas = root.querySelector('canvas');
  const staticCopy = root.querySelector('.static-copy');
  const cueEl = root.querySelector('.cue');
  const bandEls = [...root.querySelectorAll('.band')];

  const renderer = makeRenderer(canvas, { maxDpr: 1.75 });
  renderer.setClearColor(0xeef2ea, 1);
  let maxDpr = 1.75;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xeef4ef, 35, 110);
  const lights = addLightRig(renderer, scene, { shadowSize: 2048, frustum: 9.5 });
  lights.key.target.position.set(ISLAND.x, 0.5, 0);
  lights.key.position.set(ISLAND.x + 11, 13.5, 7);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 400);

  const dome = makeSkyDome(); scene.add(dome);
  const glare = makeGlare(30); glare.renderOrder = -9; scene.add(glare);

  const addClouds = list => list.map(([x, y, z, w, seed, op = 1]) => {
    const c = makeCloudSprite(seed, w, op); c.position.set(x, y, z); c.userData.x0 = x; scene.add(c); return c;
  });
  const high = addClouds(HIGH_CLOUDS), sea = addClouds(SEA_CLOUDS), low = addClouds(LOW_CLOUDS);
  const clouds = [...high, ...sea, ...low];

  // dust motes catching the light up in the sky
  const MOTES = 20;
  const moteSeed = (() => { const r = rng(311); return Array.from({ length: MOTES }, () => [-1.5 + r() * 9, 14.5 + r() * 7, -2 + r() * 5, r() * 6.28]); })();
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: puffTexture(), color: 0xffffff, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
  motes.frustumCulled = false; scene.add(motes);

  // the yard
  const island = makeIsland({
    rx: ISLAND.rx, rz: ISLAND.rz, walk: 4.55,
    bays: BIN_X.map(x => ({ x: x - ISLAND.x, z: 3.3, w: 1.72, d: 1.0 }))
  });
  island.position.x = ISLAND.x; scene.add(island);
  const props = makeProps({
    rx: ISLAND.rx, rz: ISLAND.rz,
    trees: [[-2.7, -4.0, 1.45], [-4.4, -2.7, 0.95], [4.2, -3.3, 1.65], [2.9, -4.35, 1.0]],
    bench: [0.55, -3.9, 0.06]
  });
  props.position.x = ISLAND.x; scene.add(props);

  const belt = makeBelt({ length: BELT.len, width: BELT.w, legHeight: BELT.y });
  belt.position.set(BELT.x, BELT.y, BELT.z); scene.add(belt);

  const bins = BIN_KIND.map((k, i) => {
    const b = makeBin(k); b.group.position.set(BIN_X[i], 0, BIN_Z); scene.add(b.group);
    return b;
  });
  // the shadows under the four bins are drawn as two instanced decals: contact, then the offset cast
  [[BIN.w * 0.96, BIN.d * 1.0, 0.5, 0, 0.012, 0], [BIN.w * 1.25, BIN.d * 0.95, 0.26, -0.45, 0.01, 0.02]].forEach(([w, d, op, dx, y, dz]) => {
    const one = aoDecal(w, d, op);
    one.updateMatrix();
    const all = new THREE.InstancedMesh(one.geometry, one.material, BIN_X.length);
    const m4 = new THREE.Matrix4();
    BIN_X.forEach((x, i) => { one.position.set(x + dx, y, BIN_Z + dz); one.updateMatrix(); all.setMatrixAt(i, one.matrix); });
    all.renderOrder = one.renderOrder; all.frustumCulled = false;
    scene.add(all);
  });

  const items = prepareItems(MODELS).map(it => {
    scene.add(it.g);
    it.blob = blobShadow(); scene.add(it.blob);
    return it;
  });

  // ---------- state
  let staticMode = false, idleT = 0, loadK = 0, loadT0 = 0;
  const view = { w: 1, h: 1 };

  function placeItem(it, p, intro) {
    const { s, blob, yBelt } = it;
    const { x, y, z, sc, inside, overBins: hopping } = poseItem(it, p, { intro, idleT });
    // grounding shadow: on the belt while the item is over it, on the pad otherwise
    const overBelt = Math.abs(z - BELT.z) < BELT.w * 0.55 && Math.abs(x - BELT.x) < BELT.len / 2 && y > BELT.y - 0.1;
    const surface = overBelt ? BELT.y : 0;
    const bottom = y - (yBelt - BELT.y) * (sc / s.sc[1]);
    const overBins = hopping && !overBelt;
    placeBlob(blob, x, surface, z, bottom - surface, s.foot * sc / s.sc[1]);
    if (inside || overBins) blob.visible = false;
  }

  function poseBins(p) {
    binMotion(p).forEach(({ angle, squash }, i) => {
      bins[i].setLid(angle);
      bins[i].setSquash(squash);
    });
  }

  // ---------- camera and framing
  const tgt = new THREE.Vector3(), tmp = new THREE.Vector3();
  const DOME_LIFT = 0.19;

  function aimSky() {
    camera.updateMatrixWorld();
    camera.getWorldDirection(tmp);
    // the gradient rides with the view, so there is always blue overhead and canvas at the foot of the frame
    dome.position.copy(camera.position);
    dome.rotation.x = Math.asin(tmp.y) - DOME_LIFT;
    glare.position.set(0.8, 0.88, 0.5).unproject(camera).sub(camera.position).setLength(120).add(camera.position);
  }

  function fitK() { return Math.max(1, (16 / 10) / (view.w / view.h)); }

  function updateCamera(p) {
    const u = progressToU(p);
    posCurve.getPoint(u, camera.position);
    tgtCurve.getPoint(u, tgt);
    camera.position.sub(tgt).multiplyScalar(fitK()).add(tgt);
    camera.lookAt(tgt);
    camera.fov = lerp(36, 34, p);
    camera.aspect = view.w / view.h;
    camera.setViewOffset(view.w, view.h, -piecewise(OFFSET_X, p) * view.w, 0, view.w, view.h);
    aimSky();
  }

  // The settled frame, fitted into whatever room the static copy leaves.
  const MUST = [];
  const pushBox = (x0, x1, y0, y1, z0, z1) => { for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) MUST.push([x, y, z]); };
  pushBox(BIN_X[0] - 1.15, BIN_X[3] + 1.15, 0, 3.8, BIN_Z - 0.95, BIN_Z + 0.95);
  const TALL = [...MUST], WIDE = [...MUST];
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    WIDE.push([ISLAND.x + Math.sin(a) * (ISLAND.rx + 0.4), -0.1, Math.cos(a) * (ISLAND.rz + 0.4)]);
    TALL.push([ISLAND.x + Math.sin(a) * (ISLAND.rx - 0.75), -0.1, Math.cos(a) * (ISLAND.rz + 0.4)]);
  }
  for (const list of [TALL, WIDE]) list.push([ISLAND.x, -4.3, 0], [-2.15, 3.9, -4.0], [4.75, 4.5, -3.3]);

  function frameStatic() {
    const w = view.w, h = view.h;
    const tall = h > w * 0.95;
    const copy = staticCopy.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const sideways = w > h && h < 561;
    const box = tall
      ? { l: -0.01 * w, r: 1.01 * w, t: Math.max(h * 0.3, copy.bottom - sr.top + 14), b: h - 10 }
      : { l: w * (sideways ? 0.46 : 0.42), r: w * 0.99, t: sideways ? 60 : 92, b: h - 14 };
    const pts = tall ? TALL : WIDE;
    // a tall frame looks down more, so the round pad fills the height
    const room = (box.b - box.t) / Math.max(1, box.r - box.l);
    const el = tall ? clamp(0.38 + (room - 0.8) * 0.42, 0.36, 0.78) : 0.4;
    tgt.set(0.4, 0.6, 0.2);
    const dir = new THREE.Vector3(tall ? 0.08 : 0.12, Math.sin(el), Math.cos(el)).normalize();
    camera.fov = 30; camera.aspect = w / h;
    camera.clearViewOffset();
    let dist = 30, bb;
    for (let k = 0; k < 6; k++) {
      camera.position.copy(dir).multiplyScalar(dist).add(tgt);
      camera.lookAt(tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      bb = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 };
      for (const q of pts) {
        tmp.set(...q).project(camera);
        const px = (tmp.x + 1) / 2 * w, py = (1 - tmp.y) / 2 * h;
        bb.l = Math.min(bb.l, px); bb.r = Math.max(bb.r, px); bb.t = Math.min(bb.t, py); bb.b = Math.max(bb.b, py);
      }
      dist *= Math.max((bb.r - bb.l) / (box.r - box.l), (bb.b - bb.t) / (box.b - box.t));
    }
    const ox = (bb.l + bb.r) / 2 - (box.l + box.r) / 2;
    // hang the scene just under the copy rather than floating it low
    const spare = (box.b - box.t) - (bb.b - bb.t);
    const oy = bb.t - (box.t + Math.max(0, spare) * 0.42);
    camera.setViewOffset(w, h, ox, oy, w, h);
    aimSky();
  }

  function resize() {
    const r = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    view.w = w; view.h = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(w, h, false);
    setShadowSize(lights.key, w < 1100 || maxDpr < 1.75 ? 1024 : 2048);
  }

  function draw(p, intro = 1) {
    items.forEach(it => placeItem(it, p, intro));
    poseBins(p);
    belt.userData.setOffset(V * p);
    if (staticMode) frameStatic(); else updateCamera(p);
    // clouds drift a little with the scroll, and thin out before they reach the lens
    clouds.forEach((c, i) => {
      c.position.x = c.userData.x0 + ((i % 3) - 1) * 1.6 * p;
      const dist = camera.position.distanceTo(c.position);
      c.material.opacity = c.userData.base * clamp((dist - 2) / 6);
    });
    sea.forEach(c => { c.material.opacity *= staticMode ? 0 : 1 - smooth(p, 0.7, 0.82); });
    high.forEach(c => { c.material.opacity *= staticMode ? 0 : 1 - smooth(p, 0.7, 0.85); });
    clouds.forEach(c => { c.visible = c.material.opacity > 0.01 && !c.userData.dropped; });
    const sway = 1 - smooth(p, 0.15, 0.32);
    motes.visible = !staticMode && sway > 0.01;
    if (motes.visible) {
      const a = moteGeo.attributes.position;
      moteSeed.forEach(([x, y, z, ph], i) => a.setXYZ(i, x + Math.sin(idleT * 0.23 + ph) * 0.5, y + ((idleT * 0.12 + ph) % 1.6) - 0.8, z));
      a.needsUpdate = true;
      motes.material.opacity = 0.85 * sway;
    }
    renderer.render(scene, camera);
    stats.draws++;
  }

  // ---------- adaptive quality: only ever steps down
  const stats = { rafs: 0, draws: 0, quality: 0, median: 0 };
  let samples = [];
  function sample(dt) {
    if (stats.quality >= 2 || dt <= 0 || dt > 90) return;
    samples.push(dt);
    if (samples.length < 60) return;
    const med = [...samples].sort((a, b) => a - b)[30];
    stats.median = med; samples = [];
    if (stats.quality === 0 && med > 20) { stats.quality = 1; maxDpr = 1.25; resize(); }
    else if (stats.quality === 1 && med > 28) {
      stats.quality = 2;
      items.forEach(it => it.g.traverse(o => { if (o.isMesh) o.castShadow = false; }));
      sea.forEach((c, i) => { if (i % 2) c.userData.dropped = true; });
    } else stats.quality = stats.quality === 0 ? 3 : 2;      // fast enough: stop measuring
  }

  // ---------- captions
  const rand = rng(20261129);
  const RAMP = 0.037;     // about 20vh of scroll at each end of a band in the 540vh scrub of the 840vh hero
  const bands = bandEls.map(el => {
    const fx = el.dataset.fx;
    el.querySelectorAll('[data-split]').forEach(t => splitText(t, rand, parseFloat(t.dataset.spread || '0.5'), fx === 'blur' ? 2 : 1));
    return {
      el, a: parseFloat(el.dataset.a), b: parseFloat(el.dataset.b),
      first: el.hasAttribute('data-first'), last: el.hasAttribute('data-last'),
      ramp: el.dataset.ramp ? parseFloat(el.dataset.ramp) : null,
      op: -1, k: -1, live: null
    };
  });

  function updateCaptions(p) {
    for (const b of bands) {
      const f = Math.min(RAMP, (b.b - b.a) / 3);
      const op = (b.first ? 1 : smooth(p, b.a, b.a + f)) * (b.last ? 1 : 1 - smooth(p, b.b - f, b.b));
      const ramp = b.ramp || Math.min(RAMP, (b.b - b.a) * 0.35);
      let k = clamp((p - b.a) / ramp);
      if (b.first) k = Math.max(k, loadK);
      if (Math.abs(op - b.op) > 0.004 || (b.op !== op && (op === 0 || op === 1))) {
        b.op = op; b.el.style.opacity = op.toFixed(3);
        const vis = op > 0.005 ? 'visible' : 'hidden';
        if (b.vis !== vis) { b.vis = vis; b.el.style.visibility = vis; }
        const live = op > 0.4;
        if (b.live !== live) { b.live = live; b.el.classList.toggle('live', live); }
      }
      if (Math.abs(k - b.k) > 0.008 || (b.k !== k && (k === 0 || k === 1))) {
        b.k = k; b.el.style.setProperty('--k', k.toFixed(3));
      }
    }
    const gone = p > 0.03;
    if (cueEl && cueEl.dataset.gone !== String(gone)) { cueEl.dataset.gone = String(gone); cueEl.classList.toggle('gone', gone); }
  }

  // ---------- the loop: eases toward the scroll, idles at 30 fps in the sky, and otherwise rests
  let target = 0, shown = 0, rafId = null, lastTick = 0, lastDraw = 0, onScreen = true, scrubOn = false, ready = false;
  const idleOk = () => scrubOn && onScreen && !document.hidden && shown < IDLE_LIMIT && target < IDLE_LIMIT;

  // p runs from 0 to 1 over the first 540vh of travel. The last 200vh of the 840vh hero holds the final frame.
  const ANIM_VH = 5.4;
  function progress() {
    const r = root.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, ANIM_VH * window.innerHeight));
  }

  function tick(now) {
    rafId = null;
    stats.rafs++;
    const dt = Math.max(0, Math.min(100, now - (lastTick || now)));
    lastTick = now;
    let busy = false;
    const was = shown;
    shown += (target - shown) * (1 - Math.pow(1 - 0.14, dt / 16.667));
    if (Math.abs(target - shown) < 0.0005) shown = target; else busy = true;
    if (shown !== was) busy = true;          // the frame that lands on the target is drawn too
    if (loadK < 1) {
      if (!loadT0) loadT0 = now;
      const t = clamp((now - loadT0) / 1300);
      loadK = t >= 1 ? 1 : 1 - Math.pow(1 - t, 3);
      busy = true;
    }
    const idle = idleOk();
    if (busy || (idle && now - lastDraw >= 31)) {
      if (idle) idleT += Math.min(0.1, (now - (lastDraw || now)) / 1000);
      lastDraw = now;
      draw(shown, loadK);
      updateCaptions(shown);
      if (busy) sample(dt);
    }
    if ((busy || idle) && onScreen && scrubOn && !document.hidden) rafId = requestAnimationFrame(tick);
    else { lastTick = 0; lastDraw = 0; }
  }

  function kick() { if (rafId === null && scrubOn && onScreen && !document.hidden) rafId = requestAnimationFrame(tick); }
  function stop() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } lastTick = 0; lastDraw = 0; }
  function onScroll() { target = progress(); kick(); }

  function drawStaticFrame() { idleT = 0; draw(1, 1); }

  function enableScrub() {
    if (scrubOn) return;
    scrubOn = true; staticMode = false;
    bands.forEach(b => { b.op = -1; b.k = -1; b.live = null; b.vis = null; });
    window.addEventListener('scroll', onScroll, { passive: true });
    resize();
    shown = target = progress();
    updateCaptions(shown);
    draw(shown, loadK);
    kick();
  }
  function disableScrub() {
    scrubOn = false; staticMode = true;
    window.removeEventListener('scroll', onScroll);
    stop();
    root.dataset.mode = 'static';
    resize();
    drawStaticFrame();
  }
  function applyHeroMode() {
    if (GATES.some(q => matchMedia(q).matches)) disableScrub();
    else { root.dataset.mode = 'scrub'; enableScrub(); }
  }
  const redraw = () => { if (staticMode) drawStaticFrame(); else { draw(shown, loadK); updateCaptions(shown); kick(); } };

  GATES.map(q => matchMedia(q)).forEach(m => m.addEventListener('change', applyHeroMode));

  new IntersectionObserver(es => {
    onScreen = es[es.length - 1].isIntersecting;
    if (!onScreen) stop();
    else if (scrubOn) { target = progress(); kick(); }
  }).observe(root);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (scrubOn) { target = progress(); kick(); } });

  let rzPending = false;
  const ro = new ResizeObserver(() => {
    if (rzPending) return; rzPending = true;
    requestAnimationFrame(() => {
      rzPending = false;
      resize();
      if (!staticMode) target = progress();
      redraw();
    });
  });
  ro.observe(stage); ro.observe(holder); ro.observe(staticCopy);

  applyHeroMode();
  document.documentElement.classList.add('hero-ready');
  ready = true;
  fontsReady.then(redraw);         // labels were repainted with the real display face
  return {
    applyHeroMode, redraw: () => { resize(); redraw(); }, get ready() { return ready; }, bands,
    debug: { renderer, scene, camera, dome, glare, clouds, motes, bins, items, stats, draw: p => draw(p), get shown() { return shown; }, get looping() { return rafId !== null; } }
  };
}
