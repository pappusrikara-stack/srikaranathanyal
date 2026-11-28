// Belt Rush in 3D: the island, the belt, four bins and the items. It draws what rush.js tells it to.
import * as THREE from 'three';
import { makeRenderer, addLightRig, makeCloudSprite, puffTexture, blobShadow, placeBlob, aoDecal, fontsReady, disposeTree, clamp, rng } from './world.js';
import { BIN, makeBin, makeIsland, makeBelt } from './models.js';
import { flightU, flightLid, flightSquash, RUSH_T } from './flight.js';
import { IDS, BELT, BIN_X, BIN_Z, BIN_S, FALL, rushCamera, beltItem, standOnBelt, rushFlight, fallPose } from './rush-layout.js';

export function createRushStage(canvas, { onPick } = {}) {
  const renderer = makeRenderer(canvas, { alpha: true, maxDpr: 1.75 });
  let maxDpr = 1.75;
  const scene = new THREE.Scene();
  const lights = addLightRig(renderer, scene, { shadowSize: 1024, frustum: 8 });
  lights.key.position.set(8, 12, 7);
  const camera = new THREE.PerspectiveCamera(34, 2, 0.5, 90);

  const yard = makeIsland({ rx: 7.1, rz: 4.5 });
  yard.position.z = -0.1; scene.add(yard);
  [[-11, 2.2, -13, 6, 1], [11.5, 2.8, -14, 7, 2], [1.5, 3.4, -19, 6.5, 3]].forEach(([x, y, z, w, seed]) => {
    const c = makeCloudSprite(seed, w, 0.95); c.position.set(x, y, z); scene.add(c);
  });
  const belt = makeBelt({ length: BELT.len, width: BELT.w, legHeight: BELT.y });
  belt.position.set(BELT.x, BELT.y, BELT.z); scene.add(belt);

  const bins = IDS.map((id, i) => {
    const bin = makeBin(id);
    const holder = new THREE.Group();
    holder.add(aoDecal(BIN.w * 0.98, BIN.d * 1.02, 0.46), bin.group);
    holder.position.set(BIN_X[i], 0, BIN_Z);
    holder.scale.setScalar(BIN_S);
    scene.add(holder);
    return { id, bin, holder, peek: 0, peekTo: 0 };
  });

  // the sunflower ring that marks the front item
  const ring = new THREE.Group();
  const under = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffc83d, depthWrite: false, toneMapped: false, transparent: true }));
  const edge = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.84, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x13261f, depthWrite: false, toneMapped: false, transparent: true, opacity: 0.7 }));
  under.renderOrder = edge.renderOrder = 2;
  ring.add(under, edge); ring.position.set(0, BELT.y + 0.014, BELT.z); ring.visible = false;
  scene.add(ring);

  const live = new Set();           // handles standing on the belt
  let flights = [], falls = [], puffs = [], seed = 1, w = 0, h = 0;

  function layout() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch) return false;
    if (cw !== w || ch !== h) {
      w = cw; h = ch;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h, false);
      const c = rushCamera(w / h);
      camera.aspect = w / h; camera.fov = c.fov;
      camera.position.copy(c.pos); camera.lookAt(c.target);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    }
    return true;
  }

  function discard(obj) { scene.remove(obj); disposeTree(obj); }

  function add(model, x) {
    const item = beltItem(model);
    const blob = blobShadow();
    const handle = { item, blob, size: Math.min(1.5, item.footprint) };
    scene.add(item.rig, blob);
    live.add(handle);
    move(handle, x);
    return handle;
  }
  function move(handle, x) {
    standOnBelt(handle.item, x);
    placeBlob(handle.blob, x, BELT.y, BELT.z, 0, handle.size);
    handle.blob.visible = Math.abs(x) < BELT.len / 2;
    handle.x = x;
  }
  function mark(handle) {
    ring.visible = !!handle;
    if (handle) ring.position.x = handle.x;
  }
  function leaveBelt(handle) {
    live.delete(handle);
    scene.remove(handle.blob); handle.blob.material.dispose();
  }
  function remove(handle) { leaveBelt(handle); discard(handle.item.rig); }

  // into the picked bin, whatever the right one is
  function fly(handle, i) {
    leaveBelt(handle);
    seed++;
    const r = rng(seed * 977);
    const flight = rushFlight(handle.item, handle.x, i, new THREE.Vector3(1, r() - 0.5, r() - 0.5));
    scene.add(flight.pivot);
    flights.push({ obj: flight.pivot, poseAt: flight.poseAt, i, t: 0, puffed: false });
  }
  function fall(handle) {
    leaveBelt(handle);
    falls.push({ item: handle.item, x: handle.x, t: 0 });
  }

  function puff(i) {
    const r = rng(seed * 131 + 7);
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
      s.renderOrder = 20;
      const a = k / 6 * Math.PI * 2 + r() * 0.6;
      const from = new THREE.Vector3(BIN_X[i], (BIN.h + 0.1) * BIN_S, BIN_Z + 0.4);
      scene.add(s);
      puffs.push({ s, t: 0, from, dir: new THREE.Vector3(Math.cos(a) * (0.75 + r() * 0.35), 0.25 + Math.abs(Math.sin(a)) * 0.4, Math.sin(a) * 0.2) });
    }
  }

  function step(dt) {
    // while something is in the air the hover peek stays down: only the target lid moves
    const inAir = flights.some(f => f.t < RUSH_T.gone);
    const angle = bins.map(b => {
      b.peek += ((inAir ? 0 : b.peekTo) - b.peek) * (1 - Math.pow(0.0006, dt * 1.6));
      return b.peek;
    });
    const squash = [0, 0, 0, 0];
    flights = flights.filter(f => {
      f.t += dt;
      if (f.obj) {
        if (f.t < RUSH_T.gone) f.poseAt(flightU(f.t, RUSH_T));
        else { discard(f.obj); f.obj = null; }       // the lid is shut, so nothing vanishes in view
      }
      angle[f.i] = Math.max(angle[f.i], flightLid(f.t, RUSH_T));
      squash[f.i] = Math.max(squash[f.i], flightSquash(f.t, RUSH_T));
      if (f.t >= RUSH_T.gone && !f.puffed) { f.puffed = true; puff(f.i); }
      return f.t < RUSH_T.done;
    });
    falls = falls.filter(f => {
      f.t += dt;
      const q = clamp(f.t / FALL.seconds);
      const tip = fallPose(f.item, f.x, q);
      f.item.rig.rotation.z = tip;
      if (q < 1) return true;
      discard(f.item.rig);
      return false;
    });
    puffs = puffs.filter(p => {
      p.t += dt;
      const t = p.t / 0.3;
      if (t >= 1) { scene.remove(p.s); p.s.material.dispose(); return false; }
      const e = 1 - Math.pow(1 - t, 3);
      p.s.position.copy(p.from).addScaledVector(p.dir, e);
      p.s.scale.setScalar(0.2 + 0.3 * e);
      p.s.material.opacity = 1 - t * t;
      return true;
    });
    bins.forEach((b, i) => { b.bin.setLid(angle[i]); b.bin.setSquash(squash[i]); });
  }

  const stats = { frames: 0, slow: 0 };
  let samples = [];
  function sample(ms) {
    if (stats.slow >= 2 || ms <= 0 || ms > 90) return;
    samples.push(ms);
    if (samples.length < 60) return;
    const med = [...samples].sort((a, b) => a - b)[30];
    samples = [];
    if (stats.slow === 0 && med > 20) { stats.slow = 1; maxDpr = 1.15; w = 0; }
    else if (stats.slow === 1 && med > 28) { stats.slow = 2; renderer.shadowMap.autoUpdate = false; lights.key.castShadow = false; }
  }

  function render() {
    if (!layout()) return;
    renderer.render(scene, camera);
    stats.frames++;
  }

  function clear() {
    [...live].forEach(remove);
    flights.forEach(f => f.obj && discard(f.obj)); flights = [];
    falls.forEach(f => discard(f.item.rig)); falls = [];
    puffs.forEach(p => { scene.remove(p.s); p.s.material.dispose(); }); puffs = [];
    bins.forEach(b => { b.peek = b.peekTo = 0; b.bin.setLid(0); b.bin.setSquash(0); });
    mark(null);
  }

  // css pixels of a point just above a bin, for the +1 that floats up
  function above(i) {
    const v = new THREE.Vector3(BIN_X[i], BIN.h + 0.55, BIN_Z + 0.5).project(camera);
    return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
  }

  // ---------- tapping a bin
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function binAt(e) {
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
  function peek(id) { bins.forEach(b => { b.peekTo = b.id === id ? 0.45 : 0; }); }
  canvas.addEventListener('click', e => { const id = binAt(e); if (id && onPick) onPick(id); });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const id = binAt(e);
    canvas.style.cursor = id ? 'pointer' : '';
    peek(id);
  });
  canvas.addEventListener('pointerleave', () => peek(null));

  new ResizeObserver(() => { w = 0; render(); }).observe(canvas);
  fontsReady.then(render);

  return {
    add, move, mark, remove, fly, fall, step, render, sample, clear, peek, above,
    setBelt: d => belt.userData.setOffset(-d),
    get busy() { return flights.length + falls.length + puffs.length > 0; },
    debug: { renderer, bins, camera, stats }
  };
}
