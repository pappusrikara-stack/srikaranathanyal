// Belt Rush: where everything stands, how fast it goes, and how an item leaves the belt.
// No renderer and no DOM, so the game and the collision checker work from the same numbers.
import * as THREE from 'three';
import { display, restTurn } from './thumbs.js';
import { prepFlight } from './flight.js';

export const IDS = ['recycle', 'compost', 'trash', 'dropoff'];
export const BELT = { x: 0, y: 1.6, z: -0.9, len: 9, w: 1.9 };   // y is the running surface
export const BIN_X = [-3.3, -1.1, 1.1, 3.3];
export const BIN_Z = 1.5;
export const BIN_S = 1;
export const SPAWN_X = -4.4;
export const END_X = 4.6;
export const PICKUP_X = 0;             // reduced motion: the one item waits here
export const ITEM_SIZE = 1.2;
export const SPEED = { start: 0.9, step: 0.04, max: 2.2 };       // units a second, up after each right sort
export const GAP = { start: 2.4, step: 0.05, min: 1.1 };         // seconds between items
export const FALL = { seconds: 0.5, angle: 1.2 };

const FOV = 34;
export function rushCamera(aspect) {
  const narrow = aspect < 1.1;
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  // high enough that the belt reads clearly above the bins, centred so a flight stays in the frame
  const target = narrow ? new THREE.Vector3(0, 1.9, 0.2) : new THREE.Vector3(0, 2.05, 0.2);
  const dir = (narrow ? new THREE.Vector3(0, 9.4, 12) : new THREE.Vector3(1, 8.8, 13)).normalize();
  // far enough to hold all four bins and the whole belt
  const d = narrow ? Math.max(14, 4.75 / (tan * aspect)) : Math.max(12.8, 5.7 / (tan * aspect));
  return { fov: FOV, pos: target.clone().addScaledVector(dir, d), target };
}

// An item dressed for the belt. baseY puts its lowest point on the running surface.
export function beltItem(model) {
  const item = display(model, ITEM_SIZE);
  item.rig.position.set(0, 0, 0);
  const box = new THREE.Box3().setFromObject(item.rig, true);
  item.baseY = BELT.y + 0.004 - box.min.y;
  return item;
}
export function standOnBelt(item, x) { item.rig.position.set(x, item.baseY, BELT.z); }

// The flight from the belt into a bin: from behind, up above the open lid, then straight down.
export function rushFlight(item, x, binIndex, axis) {
  standOnBelt(item, x);
  const rigPos = item.rig.position.clone();
  const startQ = restTurn(item);
  item.rig.removeFromParent();
  return prepFlight({
    rig: item.rig, rigPos, startQ, behind: true, axis,
    bin: { pos: new THREE.Vector3(BIN_X[binIndex], 0, BIN_Z), s: BIN_S, rotY: 0 }
  });
}

// Off the end: out past the roller, tipping as it goes, then down. q runs 0 to 1.
export function fallPose(item, x0, q) {
  const out = 1 - (1 - q) * (1 - q);
  item.rig.position.set(x0 + 1.25 * out, item.baseY + 0.15 * Math.sin(Math.PI * Math.min(1, q * 2)) - (item.baseY - 0.25) * q * q, BELT.z);
  return -FALL.angle * q;
}
