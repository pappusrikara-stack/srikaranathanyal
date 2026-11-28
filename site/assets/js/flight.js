// The one drop path. The hero, the game stage, Belt Rush and the collision checker all use it, so every
// item that goes into a bin moves the same way: up, across above the lid, then straight down.
// Pure maths: no DOM, no renderer, no scene.
import * as THREE from 'three';

export const RIM_TOP = 1.825;                       // bin-local, unscaled
export const LID_OPEN = 1.95;                       // rad. Fully open: the lid leans back behind the opening
export const SAFE = { hx: 0.70, hz: 0.56, floor: 0.16, under: 0.08 };   // usable inside box, bin-local unscaled
export const HINGE = { y: 1.825, z: -0.84 };
// the lid panel's own bounds, measured from the lid hinge (dev/collide.html checks these against the mesh)
export const LID_BOX = { y: [-0.078, 0.168], z: [-0.19, 1.81] };

// highest bin-local y of the lid at angle a
export function lidTopAt(a) {
  let top = -Infinity;
  for (const y of LID_BOX.y) for (const z of LID_BOX.z) top = Math.max(top, HINGE.y + y * Math.cos(a) + z * Math.sin(a));
  return top;
}
export const LID_TOP = Math.max(...Array.from({ length: 49 }, (_, i) => lidTopAt(LID_OPEN * i / 48)));

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const inOutSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
const bump = q => Math.sin(Math.PI * clamp(q)) * (1 - clamp(q));
const UP = new THREE.Vector3(0, 1, 0);

// Largest scale that lets an item (half extents at scale 1) rest inside a bin of scale s.
export function fitScale(half, s, slot) {
  return Math.min(
    slot.hx * s / half.x,
    SAFE.hz * s / half.z,
    (RIM_TOP - SAFE.under - SAFE.floor) * s / (2 * half.y)
  ) * 0.92;
}

// from: item centre at u = 0. bin: { pos, s, rotY }. slot: { x, z, hx } bin-local.
// half and radius: half extents and half diagonal at the rest orientation and final scale.
export function planDrop({ from, bin, slot, half, radius, behind, restLift = 0 }) {
  const s = bin.s;
  const toWorld = (x, y, z) => new THREE.Vector3(x, 0, z).applyAxisAngle(UP, bin.rotY || 0)
    .setY(y).multiplyScalar(s).add(bin.pos);
  const R = toWorld(slot.x, SAFE.floor + half.y / s + restLift, slot.z || 0);
  const hoverY = behind ? LID_TOP + radius / s + 0.15 : RIM_TOP + half.y / s + 0.30;
  const H = toWorld(slot.x, hoverY, slot.z || 0);
  const p0 = from.clone();
  // From the front the item slides across before it goes back, so it never cuts over a neighbour's lid.
  const arch = behind ? 1.4 : 0.5;     // from the belt it has to be high before it reaches the lids
  const c1 = new THREE.Vector3(behind ? p0.x : H.x, Math.max(p0.y, H.y) + arch, p0.z);
  const c2 = H.clone(); c2.y += arch;
  const curve = new THREE.CubicBezierCurve3(p0, c1, c2, H);

  function at(u) {
    u = clamp(u);
    const pos = new THREE.Vector3();
    if (u < 0.60) curve.getPoint(inOutSine(u / 0.60), pos);
    else if (u < 0.92) { const q = (u - 0.60) / 0.32; pos.copy(H).lerp(R, q * q); }
    else { const q = (u - 0.92) / 0.08; pos.copy(R); pos.y += 0.03 * s * bump(q); }
    return {
      pos,
      tumble: u < 0.45 ? Math.pow(Math.sin(Math.PI * u / 0.45), 2) : 0,   // 0 is the rest orientation
      turn: smooth(u, 0, 0.55),                                           // start orientation to rest
      scaleK: smooth(u, 0, 0.5)                                           // start scale to fit scale
    };
  }
  return { at, H, R };
}

// ---------------------------------------------------------------- timed flights (game stage, Belt Rush)

// Seconds. The lid is open before the item arrives and starts to close only after the drop is done.
export const STAGE_T = { open: [0.05, 0.28], travel: 0.50, drop: 0.66, end: 0.68, close: [0.68, 0.84], gone: 0.84, squash: 0.16, done: 1.0 };
// lid: how far it swings. On the belt it stops near upright, so it never leans back over the items riding there.
export const RUSH_T = { lid: 1.55, open: [0.0, 0.20], travel: 0.44, drop: 0.57, end: 0.59, close: [0.595, 0.70], gone: 0.70, squash: 0.16, done: 0.86 };

export function flightU(t, T) {
  if (t <= T.travel) return 0.60 * clamp(t / T.travel);
  if (t <= T.drop) return 0.60 + 0.32 * (t - T.travel) / (T.drop - T.travel);
  return 0.92 + 0.08 * clamp((t - T.drop) / (T.end - T.drop));
}
export function flightLid(t, T) {
  const open = smooth(t, T.open[0], T.open[1]) * (1 - smooth(t, T.close[0], T.close[1]));
  const q = (t - T.close[1]) / T.squash;
  return (T.lid ?? LID_OPEN) * open + (q > 0 ? 0.22 * bump(q) : 0);
}
export const flightSquash = (t, T) => (t > T.gone ? 0.1 * bump((t - T.close[1]) / T.squash) : 0);

// Bounds of an object posed at its rest orientation about the origin: centre, half extents, half diagonal.
export function boxOf(obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj, true);
  const size = box.getSize(new THREE.Vector3());
  return { centre: box.getCenter(new THREE.Vector3()), half: size.clone().multiplyScalar(0.5), radius: size.length() / 2 };
}

// Turns a display object into a flight into a bin. Pass the rig already turned to its rest orientation.
// rigPos is where it stands now, and startQ how it is turned away from that rest orientation now.
export function prepFlight({ rig, rigPos, startQ, bin, behind, slot = { x: 0, z: 0, hx: SAFE.hx }, maxK = 0.55, axis }) {
  rig.position.set(0, 0, 0);
  const rest = boxOf(rig);
  const k = Math.min(maxK, fitScale(rest.half, bin.s, slot));
  const restQ = new THREE.Quaternion().setFromAxisAngle(UP, bin.rotY || 0);
  // the pivot turns the item about its own middle
  const pivot = new THREE.Group();
  rig.position.copy(rest.centre).multiplyScalar(-1);
  pivot.add(rig);
  const from = rest.centre.clone().applyQuaternion(startQ).add(rigPos);
  const plan = planDrop({
    from, bin, slot, behind,
    half: rest.half.clone().multiplyScalar(k), radius: rest.radius * k
  });
  const spinAxis = (axis || new THREE.Vector3(1, 0.25, 0.35)).clone().normalize();
  const q = new THREE.Quaternion(), tq = new THREE.Quaternion();
  function poseAt(u) {
    const a = plan.at(u);
    pivot.position.copy(a.pos);
    q.copy(startQ).slerp(restQ, a.turn);
    tq.setFromAxisAngle(spinAxis, 2.4 * a.tumble);
    pivot.quaternion.copy(tq).multiply(q);
    pivot.scale.setScalar(1 + (k - 1) * a.scaleK);
  }
  poseAt(0);
  return { pivot, poseAt, plan, k };
}
