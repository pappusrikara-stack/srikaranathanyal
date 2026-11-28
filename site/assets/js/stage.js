// The game stage: a small slice of the Sorting Yard with four bins and a turntable.
// Nothing here ever knows whether a pick was right. The item always flies into the bin the player
// picked, with the same motion for every pick, phase and version. reveal() is only called by the
// game's instant_feedback practice branch.
// Every public method is fire-and-forget and never throws into the game.
import * as THREE from 'three';
import {
  makeRenderer, addLightRig, makeCloudSprite, puffTexture, blobShadow, placeBlob, aoDecal, fontsReady,
  disposeTree, M, clamp, smooth, rng
} from './world.js';
import { BIN, makeBin, makeIsland } from './models.js';
import { prepFlight, flightU, flightLid, flightSquash, STAGE_T } from './flight.js';
import { display, restTurn, thumbnails } from './thumbs.js';

const IDS = ['recycle', 'compost', 'trash', 'dropoff'];
export const TT_H = 0.22;                // turntable top
const CAM_FOV = 30;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const bump = q => Math.sin(Math.PI * clamp(q)) * (1 - clamp(q));

// Where everything stands on a canvas of w by h pixels during play. Pure, so the collision checker can
// reproduce the wide and narrow layouts without a canvas.
export function layoutFor(w, h, mode = 'play') {
  const aspect = w / h, tan = Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2));
  const narrow = aspect < 1.3;
  let binS, binZ, turnZ, cam, target, yard;
  if (narrow) {
    binS = 0.77; binZ = -2.0; turnZ = 2.05;
    const d = Math.max(8.5, 3.45 / (tan * aspect)), el = 0.56;
    cam = new THREE.Vector3(0, 0.55 + Math.sin(el) * d, 0.1 + Math.cos(el) * d);
    target = new THREE.Vector3(0, 0.55, 0.1);
    yard = [0.58, 1, 1.02];
  } else {
    binS = clamp(0.88 * Math.pow(aspect / 2.45, 0.35), 0.78, 0.94); binZ = -1.25; turnZ = 1.55;
    const d = Math.max(8.5, 4.7 / (tan * aspect));
    cam = new THREE.Vector3(0, 4.35, d);
    target = new THREE.Vector3(0, 0.82, 0.2);
    yard = [1, 1, 1];
  }
  const fwd = target.clone().sub(cam).normalize();
  const depth = new THREE.Vector3(0, 0.8, binZ).sub(cam).dot(fwd);
  const half = depth * tan * aspect;
  const gap = 12, col = (w - gap * 3) / 4;
  const bins = IDS.map((_, i) => {
    // on wide screens each bin stands right above its button; narrow screens use a fixed spacing
    const f = (i * (col + gap) + col / 2) / w;
    const x = narrow ? (i - 1.5) * 1.63 : clamp((f - 0.5) * 2 * half, -5.6, 5.6);
    return { x, z: binZ, rotY: mode === 'play' ? -x * 0.028 : 0 };
  });
  return { narrow, binS, bins, binZ, turnZ, itemSize: narrow ? 1.68 : 1.48, cam, target, yard };
}

export function createStage(canvas, opts = {}) {
  const { startArt = true, pickable = true } = opts;
  const renderer = makeRenderer(canvas, { alpha: true, maxDpr: 2 });
  let maxDpr = 2;
  const card = opts.card || canvas.closest('.game-card');
  const playBox = canvas.parentElement;
  const startBox = startArt && card ? card.querySelector('.start-art') : null;

  const scene = new THREE.Scene();
  const lights = addLightRig(renderer, scene, { shadowSize: 1024, frustum: 7 });
  lights.key.position.set(8, 12, 7);
  const camera = new THREE.PerspectiveCamera(CAM_FOV, 2, 0.5, 80);

  const yard = makeIsland({ rx: 7.1, rz: 4.5 });
  yard.position.z = -0.1; scene.add(yard);
  const farClouds = [[-10.5, 1.5, -12, 6, 1], [11.5, 2.0, -13, 7, 2], [1.5, 2.6, -18, 6.5, 3]].map(([x, y, z, w, seed]) => {
    const c = makeCloudSprite(seed, w, 0.95); c.position.set(x, y, z); scene.add(c); return c;
  });

  const bins = IDS.map(id => {
    const bin = makeBin(id);
    const ao = aoDecal(BIN.w * 0.98, BIN.d * 1.02, 0.46);
    const holder = new THREE.Group(); holder.add(ao, bin.group); scene.add(holder);
    const ring = new THREE.Group();
    const under = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.34, 96).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x13261f, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
    under.position.y = 0.014;
    const white = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 10, 96).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    white.scale.y = 0.5; white.position.y = 0.04;
    ring.add(under, white); ring.visible = false; holder.add(ring);
    return { id, bin, holder, ring, rim: white, peek: 0, peekTo: 0 };
  });

  const table = new THREE.Group();
  {
    const cream = M.toy('#fff3dc', { roughness: 0.6, clearcoat: 0.2 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, TT_H, 64), cream);
    disc.position.y = TT_H / 2; disc.receiveShadow = true; disc.castShadow = true;
    const edge = new THREE.Mesh(new THREE.TorusGeometry(1.012, 0.05, 12, 80).rotateX(Math.PI / 2), M.toy('#ffc83d'));
    edge.position.y = TT_H * 0.42;
    const face = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.012, 8, 80).rotateX(Math.PI / 2), M.std('#eadbb9', { roughness: 0.8 }));
    face.position.y = TT_H + 0.002;
    table.add(aoDecal(2.0, 2.0, 0.4), disc, edge, face);
  }
  scene.add(table);

  // the start screen stands the back pair on a low step so all four names can be read
  const STEP_H = 1.12;
  const riser = new THREE.Group();
  {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.03, STEP_H, 96), M.toy('#fff3dc', { roughness: 0.65, clearcoat: 0.15 }));
    base.scale.set(2.75, 1, 1.12); base.position.y = STEP_H / 2; base.castShadow = base.receiveShadow = true;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(1.012, 0.04, 12, 120).rotateX(Math.PI / 2), M.toy('#ffc83d'));
    trim.scale.set(2.75, 1, 1.12); trim.position.y = STEP_H - 0.2;
    const shade = aoDecal(6.0, 2.9, 0.34);
    riser.add(shade, base, trim);
  }
  riser.position.set(0, 0, -1.55); riser.visible = false; scene.add(riser);

  const blob = blobShadow(); blob.visible = false; scene.add(blob);

  // ---------- state
  const view = { w: 1, h: 1, narrow: false, mode: 'play', turnZ: 1.4, binZ: -1.2, binS: 0.8 };
  let current = null, flights = [], puffs = [], revealed = null, asked = null;
  let wantActive = false, inView = true, rafId = null, last = 0, clock = 0, seed = 1;

  const phase = () => (card ? card.dataset.phase : 'play');

  // The one canvas lives on the start screen (when its art panel is showing) or on the play screen.
  function place() {
    if (!startBox) { layout(); return; }
    const onStart = phase() === 'start' && matchMedia('(min-width: 981px)').matches;
    const home = onStart ? startBox : playBox;
    if (canvas.parentElement !== home) {
      if (onStart) home.append(canvas); else home.prepend(canvas);
    }
    startBox.classList.toggle('has-3d', onStart);
    const mode = onStart ? 'start' : 'play';
    if (mode !== view.mode) { view.mode = mode; view.w = 0; }
    layout();
  }

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;                       // hidden screen: keep the last good layout
    const changed = w !== view.w || h !== view.h;
    view.w = w; view.h = h;
    if (changed) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h, false);
    }
    const aspect = w / h;
    camera.aspect = aspect;
    camera.clearViewOffset();
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

    if (view.mode === 'start') {
      table.visible = false;
      riser.visible = true;
      const d = Math.max(11, 3.0 / (tan * aspect));
      camera.position.set(0, 1.45 + d * 0.47, d * 0.883);
      camera.lookAt(0, 1.45, 0);
      bins.forEach((b, i) => {
        b.holder.position.set((i % 2 ? 1 : -1) * (i < 2 ? 1.2 : 1.3), i < 2 ? STEP_H : 0, i < 2 ? -1.55 : 1.1);
        b.holder.rotation.y = (i % 2 ? -1 : 1) * 0.14;
        b.holder.scale.setScalar(0.9);
      });
      yard.scale.set(0.62, 1, 0.84);
      farClouds.forEach(c => { c.visible = false; });
      camera.updateProjectionMatrix();
      return;
    }

    table.visible = true;
    riser.visible = false;
    farClouds.forEach(c => { c.visible = true; });
    const L = layoutFor(w, h);
    view.narrow = L.narrow; view.binS = L.binS; view.binZ = L.binZ; view.turnZ = L.turnZ;
    camera.position.copy(L.cam);
    camera.lookAt(L.target);
    yard.scale.set(...L.yard);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    bins.forEach((b, i) => {
      b.holder.position.set(L.bins[i].x, 0, L.bins[i].z);
      b.holder.rotation.y = L.bins[i].rotY;
      b.holder.scale.setScalar(view.binS);
    });
    table.position.set(0, 0, view.turnZ);
    if (current) current.rig.position.set(0, TT_H + current.lift, view.turnZ);
  }

  const itemSize = () => (view.narrow ? 1.68 : 1.48);

  function dropItem(thing) {
    scene.remove(thing); disposeTree(thing);
  }
  function clearReveal() {
    revealed = null;
    asked = null;
    bins.forEach(b => { b.ring.visible = false; b.ring.scale.set(1, 1, 1); b.rim.material.color.set(0xffffff); });
  }

  // ---------- per-frame pose
  function step(now, dt) {
    clock += dt;
    // while something is in the air every other lid stays down: flights are only planned around closed lids
    const inAir = flights.some(f => (now - f.t0) / 1000 < STAGE_T.gone);
    const angle = bins.map(b => {
      b.peek += ((inAir ? 0 : b.peekTo) - b.peek) * (1 - Math.pow(0.0006, dt * 1.6));
      return b.peek;
    });
    const squash = [0, 0, 0, 0];

    if (view.mode === 'start' && !reduced()) {
      bins.forEach((b, i) => {
        const t = ((clock + 6 - i * 1.5) % 6) / 6;
        const open = smooth(t, 0.02, 0.14) * (1 - smooth(t, 0.24, 0.32));
        angle[i] = Math.max(angle[i], 0.72 * open);
        squash[i] = 0.05 * bump((t - 0.32) / 0.05);
      });
    } else if (view.mode === 'start') bins.forEach((b, i) => { angle[i] = 0.3; });

    if (current) {
      if (!reduced()) current.spin.rotation.y += 0.4 * dt;
      let y = TT_H + current.lift, sy = 1, sxz = 1, h = 0;
      if (current.drop !== null) {
        const t = (now - current.drop) / 1000;
        if (t < 0.26) { h = 4 * (1 - Math.pow(t / 0.26, 1.7)); y += h; }
        else if (t < 0.33) { const q = Math.sin(Math.PI * (t - 0.26) / 0.07); sy = 1 - 0.12 * q; sxz = 1 + 0.06 * q; }
        else current.drop = null;
      }
      current.rig.position.set(0, y, view.turnZ);
      current.rig.scale.set(sxz, sy, sxz);
      placeBlob(blob, 0, TT_H, view.turnZ, h, Math.min(1.8, current.footprint));
    } else blob.visible = false;

    // flights: up and over, straight down into the picked bin, the lid snaps shut, a squash, a white puff
    flights = flights.filter(f => {
      const t = (now - f.t0) / 1000;
      const b = bins[f.i];
      if (f.item) {
        if (t < STAGE_T.gone) f.poseAt(flightU(t, STAGE_T));
        else { dropItem(f.item); f.item = null; }      // the lid is shut, so nothing vanishes in view
      }
      angle[f.i] = Math.max(angle[f.i], flightLid(t, STAGE_T));
      squash[f.i] = Math.max(squash[f.i], flightSquash(t, STAGE_T));
      if (t >= STAGE_T.gone && !f.puffed) {
        f.puffed = true;
        puff(new THREE.Vector3(b.holder.position.x, (BIN.h + 0.27) * view.binS, b.holder.position.z + 0.04), now);
      }
      return t < STAGE_T.done;
    });

    puffs = puffs.filter(p => {
      const t = (now - p.t0) / 300;
      if (t >= 1) { scene.remove(p.s); p.s.material.dispose(); return false; }
      const e = easeOut(Math.max(0, t));
      p.s.position.copy(p.from).addScaledVector(p.dir, e);
      p.s.scale.setScalar(0.2 + 0.3 * e);
      p.s.material.opacity = 1 - t * t;
      return true;
    });

    bins.forEach((b, i) => {
      if (revealed && revealed.i === i) {
        const t = (now - revealed.t0) / 1000;
        angle[i] = Math.max(angle[i], 0.6 * easeOut(clamp(t / 0.2)) + (t > 0.2 ? 0.2 * bump((t - 0.2) / 0.26) : 0));
        const grow = easeOut(clamp(t / 0.28));
        b.ring.scale.set(0.7 + 0.3 * grow, 1, 0.7 + 0.3 * grow);
      }
      b.bin.setLid(angle[i]);
      b.bin.setSquash(squash[i]);
    });
  }

  function puff(at, now) {
    const r = rng(seed * 131 + 7);
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      s.renderOrder = 20;
      const a = i / 6 * Math.PI * 2 + r() * 0.6;
      const from = at.clone(); from.y -= 0.18; from.z += 0.35;
      scene.add(s);
      puffs.push({ s, t0: now, from, dir: new THREE.Vector3(Math.cos(a) * (0.75 + r() * 0.35), 0.25 + Math.abs(Math.sin(a)) * 0.4, Math.sin(a) * 0.2) });
    }
  }

  function render() {
    if (!view.w) return;
    renderer.render(scene, camera);
    stats.draws++;
  }

  // ---------- the loop runs only while it can be seen
  const stats = { rafs: 0, draws: 0, quality: 0, median: 0 };
  let samples = [];
  function sample(ms) {
    if (stats.quality >= 2 || ms <= 0 || ms > 90) return;
    samples.push(ms);
    if (samples.length < 60) return;
    const med = [...samples].sort((a, b) => a - b)[30];
    stats.median = med; samples = [];
    if (stats.quality === 0 && med > 20) { stats.quality = 1; maxDpr = 1.25; view.w = 0; layout(); }
    else if (stats.quality === 1 && med > 28) { stats.quality = 2; renderer.shadowMap.autoUpdate = false; lights.key.castShadow = false; }
    else stats.quality = stats.quality === 0 ? 3 : 2;
  }

  const shouldRun = () => wantActive && inView && !document.hidden && !reduced();

  function frame(now) {
    rafId = null;
    stats.rafs++;
    if (!shouldRun()) { last = 0; return; }
    const ms = last ? now - last : 16.7;
    last = now;
    try { step(now, Math.min(0.05, ms / 1000)); render(); sample(ms); }
    catch (e) { console.warn('game stage frame skipped', e && e.message); return; }
    rafId = requestAnimationFrame(frame);
  }
  function sync() {
    if (shouldRun()) { if (rafId === null) { last = 0; rafId = requestAnimationFrame(frame); } }
    else if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; last = 0; }
  }
  function still() { step(performance.now(), 0); render(); }

  const safe = fn => (...args) => { try { return fn(...args); } catch (e) { console.warn('game stage:', e && e.message); return undefined; } };
  const indexOf = id => IDS.indexOf(id);

  // ---------- public methods
  const show = safe(id => {
    place();
    clearReveal();
    if (current) { dropItem(current.rig); current = null; }
    current = display(id, itemSize());
    current.drop = reduced() ? null : performance.now();
    current.rig.position.set(0, TT_H + current.lift + (reduced() ? 0 : 4), view.turnZ);
    scene.add(current.rig);
    if (rafId === null) still();
    sync();
  });

  const sort = safe(binId => {
    const i = indexOf(binId);
    if (asked) clearReveal();
    if (i < 0 || !current) return;
    bins.forEach(b => { b.peekTo = 0; });
    const item = current;
    current = null;
    if (reduced() || !shouldRun()) { dropItem(item.rig); still(); return; }
    // every flight starts from the turntable (the path the collision check covers), even if picked mid-fall
    item.rig.position.set(0, TT_H + item.lift, view.turnZ);
    const rigPos = item.rig.position.clone();
    const startQ = restTurn(item);
    scene.remove(item.rig);
    seed++;
    const r = rng(seed * 977);
    const holder = bins[i].holder;
    const flight = prepFlight({
      rig: item.rig, rigPos, startQ, behind: false,
      bin: { pos: holder.position.clone(), s: view.binS, rotY: holder.rotation.y },
      axis: new THREE.Vector3(1, r() - 0.5, r() - 0.5)
    });
    scene.add(flight.pivot);
    flights.push({ item: flight.pivot, poseAt: flight.poseAt, i, t0: performance.now(), puffed: false });
    sync();
  });

  const peek = safe(binId => {
    if (reduced() || asked) return;
    bins.forEach(b => { b.peekTo = b.id === binId ? 0.45 : 0; });
  });

  // Bin or Not: point at the bin being asked about. A sunflower ring and a lifted lid.
  const ask = safe(binId => {
    const i = indexOf(binId);
    clearReveal();
    bins.forEach((b, n) => { b.peekTo = !reduced() && n === i ? 0.45 : 0; });
    if (i < 0) return;
    asked = binId;
    bins[i].rim.material.color.set(0xffc83d);
    bins[i].ring.visible = true;
    if (rafId === null) still();
  });

  const reveal = safe(binId => {
    const i = indexOf(binId);
    if (i < 0) return;
    clearReveal();
    bins[i].ring.visible = true;
    // reduced motion: the ring alone, no lid movement
    if (!reduced()) revealed = { i, t0: performance.now() };
    if (rafId === null) still();
  });

  const setActive = safe(on => {
    wantActive = !!on;
    bins.forEach(b => { b.peekTo = 0; });
    if (on) {
      place();
      if (view.mode === 'start') {
        if (current) { dropItem(current.rig); current = null; }
        clearReveal();
      }
      if (rafId === null) still();
    }
    sync();
  });

  // ---------- tapping a 3D bin answers through the very same button the keyboard and mouse use
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  let hovered = null;
  function binAt(e) {
    if (view.mode !== 'play' || phase() !== 'play') return null;
    const r = canvas.getBoundingClientRect();
    pointer.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(pointer, camera);
    let best = null, near = Infinity;
    for (const b of bins) {
      const hit = ray.intersectObject(b.bin.group, true)[0];
      if (hit && hit.distance < near) { near = hit.distance; best = b.id; }
    }
    return best;
  }
  if (pickable) {
  canvas.addEventListener('pointermove', safe(e => {
    if (e.pointerType !== 'mouse') return;
    const id = binAt(e);
    if (id === hovered) return;
    hovered = id;
    canvas.style.cursor = id ? 'pointer' : '';
    peek(id);
  }));
  canvas.addEventListener('pointerleave', safe(() => { if (hovered) { hovered = null; canvas.style.cursor = ''; peek(null); } }));
  canvas.addEventListener('click', safe(e => {
    const id = binAt(e);
    if (!id) return;
    const btn = card.querySelector(`#pick button[data-bin="${id}"]`);
    if (btn) btn.click();
  }));
  }

  // ---------- housekeeping
  new ResizeObserver(safe(() => { layout(); if (rafId === null && view.w) still(); })).observe(canvas);
  new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; sync(); }).observe(card || canvas);
  document.addEventListener('visibilitychange', sync);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', safe(() => {
    flights.forEach(f => f.item && dropItem(f.item)); flights = [];
    puffs.forEach(p => { scene.remove(p.s); p.s.material.dispose(); }); puffs = [];
    bins.forEach(b => { b.peek = b.peekTo = 0; });
    revealed = null;
    if (current) { current.drop = null; current.rig.scale.set(1, 1, 1); }
    still(); sync();
  }));
  matchMedia('(min-width: 981px)').addEventListener('change', safe(() => { place(); if (rafId === null) still(); }));
  fontsReady.then(safe(() => { if (rafId === null) still(); }));

  wantActive = phase() === 'start' || phase() === 'play';
  place();
  still();
  sync();

  return {
    show, sort, peek, ask, reveal, setActive, thumbnails, render: safe(still),
    debug: { renderer, stats, bins, view, camera, get current() { return current; }, get flights() { return flights.length; }, get looping() { return rafId !== null; } }
  };
}
