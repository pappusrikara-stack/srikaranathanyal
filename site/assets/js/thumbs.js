// How an item is presented, and small pictures of items rendered off screen.
import * as THREE from 'three';
import { makeRenderer, addLightRig, fontsReady, measure, disposeTree } from './world.js';
import { MODELS, MODEL_POSE } from './models.js';

// How each hand-built item is presented: flat things lean toward the player, the phone stands up.
const POSE = {
  cardboardBox: { tilt: 0.52, size: 1.12 },
  napkin: { tilt: 0.6, size: 1.08 },
  bubbleWrap: { tilt: 0.62, size: 1.14 },
  phone: { stand: true, size: 1.02 },
  bananaPeel: { tilt: 0.16, size: 1.14 },
  foamBox: { tilt: 0.14, size: 1.08 },
  batteryAA: { size: 0.9 },
  glassJar: { size: 0.95 }
};
const START_YAW = { foamBox: 0.55, cardboardBox: 0.35, waterBottle: 0, napkin: 0, bubbleWrap: 0.1 };
export const poseOf = id => POSE[id] || MODEL_POSE[id] || {};

// A model dressed for display: centred over its own base, scaled so its largest side is `size`.
export function display(id, size) {
  const cfg = poseOf(id);
  const model = MODELS[id]();
  const inner = new THREE.Group(); inner.add(model);
  if (cfg.stand) inner.rotation.x = Math.PI / 2 - 0.12;
  const m = measure(inner);
  const s = size * (cfg.size || 1) / Math.max(m.size.x, m.size.y, m.size.z);
  const centred = new THREE.Group(); centred.add(inner);
  inner.position.set(-m.center.x, -m.min.y, -m.center.z);
  centred.scale.setScalar(s);
  const spin = new THREE.Group(); spin.add(centred);
  spin.rotation.y = START_YAW[id] ?? cfg.yaw ?? -0.42;
  const rig = new THREE.Group(); rig.add(spin);
  const radius = Math.hypot(m.size.x, m.size.z) * s / 2;
  let lift = 0;
  if (cfg.tilt) {
    rig.rotation.x = cfg.tilt;
    lift = Math.sin(cfg.tilt) * radius * 0.78;
  }
  return { rig, spin, lift, height: m.size.y * s, footprint: Math.max(m.size.x, m.size.z) * s * 1.25 };
}

// Splits a displayed item into the flight's rest orientation (turned square to the bin) and how far it
// is turned away from that right now. Leaves the rig in the rest orientation.
export function restTurn(item) {
  const now = item.rig.quaternion.clone().multiply(item.spin.quaternion);
  item.spin.rotation.y = 0;
  const rest = item.rig.quaternion.clone().multiply(item.spin.quaternion);
  item.rig.scale.set(1, 1, 1);
  return now.multiply(rest.invert());
}

const cache = new Map();

// One short-lived renderer for item pictures. draw(id) returns its canvas with that item on it.
export function openStudio(px) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const r = makeRenderer(cv, { alpha: true, maxDpr: 1, preserve: true });
  const dispose = () => { r.dispose(); r.forceContextLoss(); };
  try {
    r.setPixelRatio(1); r.setSize(px, px, false);
    const sc = new THREE.Scene();
    addLightRig(r, sc, { shadowSize: 512, frustum: 3 }).key.castShadow = false;
    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
    return {
      draw(id) {
        const cfg = poseOf(id);
        const d = display(id, 1.6);
        d.rig.rotation.x = 0;
        sc.add(d.rig);
        const box = new THREE.Box3().setFromObject(d.rig, true);
        const sph = box.getBoundingSphere(new THREE.Sphere());
        const el = cfg.thumbEl ?? (cfg.tilt > 0.3 ? 0.95 : 0.4);
        const dist = sph.radius / Math.sin(THREE.MathUtils.degToRad(12)) * 0.93;
        cam.position.set(sph.center.x, sph.center.y + Math.sin(el) * dist, sph.center.z + Math.cos(el) * dist);
        cam.lookAt(sph.center);
        r.render(sc, cam);
        sc.remove(d.rig); disposeTree(d.rig);
        return cv;
      },
      dispose() { if (sc.environment) sc.environment.dispose(); dispose(); }
    };
  } catch (e) { dispose(); throw e; }
}
export { fontsReady };

// Small pictures of items. Resolves to data URLs in the order asked.
export function thumbnails(ids, { px = 256, format = 'image/png' } = {}) {
  const key = id => format + px + id;
  return fontsReady.then(() => {
    const todo = [...new Set(ids)].filter(id => !cache.has(key(id)));
    if (todo.length) {
      const studio = openStudio(px);
      try {
        for (const id of todo) cache.set(key(id), studio.draw(id).toDataURL(format, 0.85));
      } finally { studio.dispose(); }
    }
    return ids.map(id => cache.get(key(id)));
  });
}
