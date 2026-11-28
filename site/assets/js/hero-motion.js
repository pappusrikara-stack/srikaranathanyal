// Where everything in the hero is at scroll progress p. Pure maths on meshes: no DOM and no renderer,
// so the collision checker poses the very same items and lids that the page draws.
import * as THREE from 'three';
import { RIM_TOP, LID_OPEN, planDrop, fitScale, boxOf } from './flight.js';
import { measure, clamp, lerp, smooth, easeInOut } from './world.js';

// ---------- world layout
export const BIN_KIND = ['recycle', 'compost', 'trash', 'dropoff'];
export const BIN_X = [-3.3, -1.1, 1.1, 3.3];
export const BIN_Z = 1.7;
export const BELT = { x: 0.72, y: 2.3, z: -0.9, len: 10.2, w: 1.9 };
export const ISLAND = { x: 0.55, rx: 6.35, rz: 5.45 };
export const V = 6;                       // belt world units per unit of progress
export const HOP = 0.05;
const FALL_START = 0.24;

// sc: scale in the sky, on the belt, in the bin (at most: the bin copy is also fitted to its slot).
// rest / bin: [rx, ry, rz] on the belt and in the bin. slot / hx: place and half width inside the bin.
// peek: how far the item shows above the rim when the lids open for the last time.
export const SPEC = [
  { m: 'sodaCan', bin: 0, slot: 0, hx: 0.70, hang: [0.6, 18.6, 1.0], tL: 0.53, tH: 0.76, bz: -0.9, sc: [1.55, 1.12, 1.02], spin: [3.6, 1.7, 2.4], rest: [0, 0.35, 0], inBin: [0.2, 0.25, -0.16], peek: 0.40, foot: 0.95 },
  { m: 'plasticBag', bin: 3, slot: -0.19, hx: 0.46, hang: [3.9, 19.7, -0.6], tL: 0.56, tH: 0.79, bz: -0.82, sc: [1.4, 1.0, 0.78], spin: [2.6, 2.2, 3.1], rest: [0, 0.25, 0], inBin: [0.45, 0, 0], peek: 0.36, foot: 1.35 },
  { m: 'batteryAA', lane: -3, drift: 0.6, bin: 3, slot: 0.51, hx: 0.22, hang: [-0.5, 17.35, 0.4], tL: 0.59, tH: 0.83, bz: -0.98, sc: [1.75, 1.22, 1.18], spin: [4.4, 1.2, 3.8], rest: [0, 0.45, 0], inBin: [0.22, 0.45, 0.03], peek: 0.38, foot: 0.75 },
  { m: 'bananaPeel', bin: 1, slot: 0, hx: 0.70, hang: [2.35, 16.75, 0.2], tL: 0.62, tH: 0.87, bz: -0.88, sc: [1.1, 0.84, 0.8], spin: [2.2, 2.8, 2.0], rest: [0, 0.7, 0], inBin: [0.5, 0.1, 0], peek: 0.34, foot: 1.7 },
  { m: 'foamBox', lane: 1.2, drift: -1.2, bin: 2, slot: 0, hx: 0.70, hang: [4.75, 16.95, 1.2], tL: 0.65, tH: 0.91, bz: -0.92, sc: [1.12, 0.77, 0.8], spin: [2.8, 1.8, 2.6], rest: [0, 0.1, 0], inBin: [0.3, 0.2, 0.04], peek: 0.28, foot: 1.5 }
].map((s, i) => {
  const tx = BIN_X[s.bin] + s.slot;
  return { ...s, i, tx, landX: tx + V * (s.tH - s.tL), ph: i * 1.9 + 0.7 };
});

// ---------- camera: one smooth path through the keyframes, never stopping on the way
const KEY_P = [0, 0.22, 0.40, 0.52, 0.64, 0.80, 1.0];
const KEY_POS = [[2.0, 18.5, 15.5], [1.9, 18.05, 15.0], [2.8, 11.6, 16.2], [5.2, 6.6, 16.6], [5.6, 5.7, 16.6], [3.9, 6.5, 17.3], [2.4, 8.0, 18.1]];
const KEY_TGT = [[1.6, 18.2, 0], [1.6, 17.65, 0], [1.35, 8.4, 0], [0.7, 2.6, 0], [0.55, 2.25, 0], [0.25, 1.45, 0.4], [0.2, 0.62, 0.4]];

export const posCurve = new THREE.CatmullRomCurve3(KEY_POS.map(v => new THREE.Vector3(...v)), false, 'centripetal');
export const tgtCurve = new THREE.CatmullRomCurve3(KEY_TGT.map(v => new THREE.Vector3(...v)), false, 'centripetal');

// Progress to curve parameter with a monotone cubic: eases out of the first key and into the last,
// and keeps a steady speed through every key between.
export const progressToU = (() => {
  const n = KEY_P.length, u = KEY_P.map((_, i) => i / (n - 1));
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((u[i + 1] - u[i]) / (KEY_P[i + 1] - KEY_P[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  return p => {
    let i = 0;
    while (i < n - 2 && p > KEY_P[i + 1]) i++;
    const h = KEY_P[i + 1] - KEY_P[i], t = clamp((p - KEY_P[i]) / h), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * u[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * u[i + 1] + (t3 - t2) * h * m[i + 1];
  };
})();

const tmpY = new THREE.Vector3();
const camY = p => { tgtCurve.getPoint(progressToU(p), tmpY); return tmpY.y; };
const euler = new THREE.Euler();
const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(euler.set(x, y, z, 'YXZ'));

// Builds the five items and measures each one once per pose. Items turn about their middle.
// A few hundred outermost points of an item, enough to find its lowest point at any turn.
function hullPoints(root) {
  root.updateMatrixWorld(true);
  const all = [], v = new THREE.Vector3();
  root.traverse(o => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    const copies = o.isInstancedMesh ? o.count : 1;
    for (let n = 0; n < copies; n++) {
      const m = o.matrixWorld.clone();
      if (o.isInstancedMesh) { const im = new THREE.Matrix4(); o.getMatrixAt(n, im); m.multiply(im); }
      for (let i = 0; i < pos.count; i++) all.push(v.fromBufferAttribute(pos, i).applyMatrix4(m).clone());
    }
  });
  const keep = new Set(), N = 320;
  for (let k = 0; k < N; k++) {
    const y = 1 - 2 * (k + 0.5) / N, r = Math.sqrt(1 - y * y), a = k * 2.399963;
    const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    let best = 0, far = -Infinity;
    all.forEach((q, i) => { const d = q.dot(dir); if (d > far) { far = d; best = i; } });
    keep.add(best);
  }
  return [...keep].map(i => all[i]);
}

// how far below its turning point the item reaches, turned by q and scaled (sx, sy, sx)
const lowM = new THREE.Matrix4();
function lowest(hull, q, sx, sy) {
  const e = lowM.makeRotationFromQuaternion(q).elements;
  let low = 0;
  for (const p of hull) low = Math.min(low, e[1] * p.x * sx + e[5] * p.y * sy + e[9] * p.z * sx);
  return low;
}

export function prepareItems(MODELS) {
  return SPEC.map(s => {
    const model = MODELS[s.m]();
    const m = measure(model);
    model.position.set(-m.center.x, -m.center.y, -m.center.z);
    const g = new THREE.Group(); g.add(model); g.rotation.order = 'YXZ';
    const hull = hullPoints(g);
    const posed = rot => { g.rotation.set(...rot); const b = boxOf(g); return b; };
    const onBelt = posed(s.rest), inBin = posed(s.inBin);
    // the bag is measured to the top of its body: the handles are a short loop above
    let bodyTop = inBin.centre.y + inBin.half.y;
    g.traverse(o => {
      if (o.isMesh && o.userData.body) { g.updateMatrixWorld(true); bodyTop = new THREE.Box3().setFromObject(o, true).max.y; }
    });
    g.rotation.set(0, 0, 0);
    const scBin = Math.min(s.sc[2], fitScale(inBin.half, 1, { x: s.slot, hx: s.hx }));
    const it = {
      s, g, scBin, hull,
      yBelt: BELT.y - (onBelt.centre.y - onBelt.half.y) * s.sc[1],
      onBelt, inBin
    };
    const bq = quat(...s.rest);
    it.beltQ = bq;
    it.binQ = quat(...s.inBin);
    // the drop path runs through the middle of the item's box, so convert from the turning point
    it.offBelt = onBelt.centre.clone().multiplyScalar(s.sc[1]);
    const from = new THREE.Vector3(s.tx, it.yBelt, s.bz).add(it.offBelt);
    it.half = inBin.half.clone().multiplyScalar(scBin);
    it.plan = planDrop({
      from, behind: true,
      bin: { pos: new THREE.Vector3(BIN_X[s.bin], 0, BIN_Z), s: 1, rotY: 0 },
      slot: { x: s.slot, z: 0, hx: s.hx },
      half: it.half, radius: inBin.radius * scBin
    });
    // the settled peek: the top shows above the rim, the bottom stays well inside
    const rimPeek = RIM_TOP + s.peek - (bodyTop - inBin.centre.y) * scBin;
    it.yPeek = Math.max(it.plan.R.y, Math.min(rimPeek, RIM_TOP - 0.15 + it.half.y));
    return it;
  });
}

// ---------- items
const finaleRise = (bin, p) => smooth(p, 0.955 + bin * 0.005, 0.98 + bin * 0.005);
const wobbleE = new THREE.Euler();

// Sets it.g to where the item is at progress p. Returns what the page needs for its shadow.
export function poseItem(it, p, { intro = 1, idleT = 0 } = {}) {
  const { s, g } = it;
  const sway = 1 - smooth(p, 0.15, 0.30);
  const u = clamp((p - FALL_START) / (s.tL - FALL_START));
  const eu = easeInOut(u);
  let x = lerp(s.hang[0], s.landX, eu) + (s.drift || 0) * Math.sin(Math.PI * u);
  // The camera falls with them: each item keeps a place in the frame, swoops a little above it,
  // then drops the last stretch onto the belt faster and faster (gravity feel).
  const inFrame = camY(p) + (s.hang[1] - camY(0)) * (1 - 0.35 * eu) + 1.5 * Math.sin(Math.PI * clamp(u * 1.15)) * (s.i > 1 ? 1 : 0.35);
  let y = u <= 0 ? lerp(s.hang[1], inFrame, smooth(p, 0.12, FALL_START)) : lerp(inFrame, it.yBelt, u * u * u);
  y = Math.max(y, it.yBelt);
  // each falls in its own lane, a little nearer or farther, so none of them pass through each other
  let z = lerp(s.hang[2], s.bz, eu) + (s.lane || 0) * Math.sin(Math.PI * u);
  let sc = lerp(s.sc[0], s.sc[1], eu);
  // alive up in the sky: a slow bob and turn that fades out as the fall begins
  y += Math.sin(idleT * 0.8 + s.ph) * 0.25 * sway;
  y += (1 - intro) * (1 - intro) * 2.2 * (1 - smooth(p, 0.1, 0.25));
  const tum = Math.max(0, s.tL - p) / (s.tL - FALL_START);       // 1 while hanging, 0 on landing
  const hold = smooth(tum, 0, 1);
  let rx = s.rest[0] + s.spin[0] * 0.14 * Math.sin(tum * 3.1) + 0.16 * Math.sin(s.ph * 2.3) * hold + 0.15 * Math.sin(idleT * 0.5 + s.ph) * sway;
  let ry = s.rest[1] + idleT * 0.35 * sway + Math.PI * 2 * clamp(1 - tum) * (1 - smooth(p, s.tL - 0.001, s.tL)) + (1 - intro) * 0.8 * sway;
  let rz = s.rest[2] + 0.2 * Math.sin(s.ph) * hold + s.spin[2] * 0.2 * Math.sin(tum * Math.PI * 2);
  let sy = 1, sxz = 1;
  if (p >= s.tL) {
    ry = s.rest[1]; rx = s.rest[0]; rz = s.rest[2];
    const t = clamp((p - s.tL) / 0.05);
    y = it.yBelt;
    if (t < 1) y += 0.34 * Math.sin(Math.PI * t) * (1 - t);
    const q = clamp((p - s.tL) / 0.014);
    if (p < s.tL + 0.014) { const sq = 0.17 * Math.sin(Math.PI * q); sy = 1 - sq; sxz = 1 + sq * 0.5; y -= sq * (it.yBelt - BELT.y); }
    rz += 0.12 * Math.sin(Math.PI * t) * (1 - t) * (s.i % 2 ? 1 : -1);
    x = s.tx + V * Math.max(0, s.tH - p);
    z = s.bz;
  }

  if (p <= s.tH) {
    g.rotation.set(rx, ry, rz);
    // whatever way it is turned, no corner goes down through the belt
    if (p > FALL_START) y = Math.max(y, BELT.y - lowest(it.hull, g.quaternion, sc * sxz, sc * sy));
    g.position.set(x, y, z);
    g.scale.set(sc * sxz, sc * sy, sc * sxz);
    return { x, y, z, sc, inside: false, overBins: false };
  }

  // the hop: up off the belt, across above the open lid, then straight down into the bin
  const h = clamp((p - s.tH) / HOP);
  const a = it.plan.at(h);
  sc = lerp(s.sc[1], it.scBin, a.scaleK);
  // while the item turns from its belt pose to its bin pose, the middle of its box moves with the blend
  const off = it.onBelt.centre.clone().lerp(it.inBin.centre, a.turn).multiplyScalar(sc);
  const pos = a.pos.sub(off);
  // when the lids stand open for the last time, everything inside bobs up to be seen
  const w = finaleRise(s.bin, p);
  if (w > 0) pos.y += (it.yPeek - it.plan.R.y) * w + 0.05 * Math.sin(Math.PI * w) * (1 - w);
  g.position.copy(pos);
  // the bag swings its bottom away from the battery that follows it along the belt
  const spinSign = s.bin === 3 ? -1 : s.i % 2 ? 1 : -1;
  wobbleE.set(0.8 * a.tumble, 0, 0.45 * a.tumble * spinSign, 'YXZ');
  g.quaternion.setFromEuler(wobbleE).multiply(it.beltQ.clone().slerp(it.binQ, a.turn));
  g.scale.setScalar(sc);
  return { x: pos.x, y: pos.y, z: pos.z, sc, inside: h > 0.55, overBins: true };
}

// ---------- the Gulp: lids as pure functions of progress
const finaleLid = (i, p) => smooth(p, 0.925 + i * 0.005, 0.95 + i * 0.005);

export function binMotion(p) {
  return BIN_KIND.map((_, i) => {
    let angle = 0, squash = 0;
    for (const s of SPEC) {
      if (s.bin !== i) continue;
      // fully open before the item arrives; closes only once it is down inside
      const open = smooth(p, s.tH - 0.035, s.tH - 0.008) * (1 - smooth(p, s.tH + HOP + 0.004, s.tH + HOP + 0.019));
      const q = clamp((p - (s.tH + HOP + 0.019)) / 0.03);
      angle = Math.max(angle, LID_OPEN * open + 0.22 * Math.sin(Math.PI * q) * (1 - q));
      squash = Math.max(squash, 0.09 * Math.sin(Math.PI * q) * (1 - q * 0.6));
    }
    // two items share the drop-off bin: its lid stays open from the bag until after the battery
    const shared = SPEC.filter(s => s.bin === i);
    if (shared.length > 1) {
      const first = Math.min(...shared.map(s => s.tH)), last = Math.max(...shared.map(s => s.tH));
      angle = Math.max(angle, LID_OPEN * smooth(p, first - 0.035, first - 0.008) * (1 - smooth(p, last + HOP + 0.004, last + HOP + 0.019)));
      // no gulp while the lid is held open
      if (p < last + HOP + 0.019) squash = 0;
    }
    // finale: all four open in a wave and stay open, leaning back behind the openings
    const w = finaleLid(i, p);
    angle = Math.max(angle, LID_OPEN * w);
    return { angle: Math.min(angle, LID_OPEN), squash: squash * (1 - w) };
  });
}
export const binAngles = p => binMotion(p).map(b => b.angle);
