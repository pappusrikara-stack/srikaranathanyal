// Geometric collision check. Dev tool only: no page on the site links to it.
// It builds the same meshes the pages draw, poses them with the same code, and looks for items passing
// through lids, bin walls, rims, floors, the belt or each other. Open as dev/collide.html?coach=control.
// Options: only=hero,stage,rush,rush2,colours (rush2 is rush with every other lid open as far as a second flight opens it),
// selftest=1 (also runs known-bad paths and fails if the checker does not catch them).
import * as THREE from 'three';
import { MODELS, BIN, makeBin } from '../assets/js/models.js';
import { measure, lerp, clamp } from '../assets/js/world.js';
import { ITEMS } from '../assets/js/items.js';
import * as RL from '../assets/js/rush-layout.js';
import { LID_BOX, SAFE, RUSH_T, prepFlight, flightU, flightLid, flightSquash, STAGE_T } from '../assets/js/flight.js';
import * as heroMotion from '../assets/js/hero-motion.js';
import { layoutFor, TT_H } from '../assets/js/stage.js';
import { display, restTurn } from '../assets/js/thumbs.js';

export const TOL = 0.005;                 // world units of penetration that count as a hit
const MAX_VERTS = 3000;
const IDS = ['recycle', 'compost', 'trash', 'dropoff'];

// ---------------------------------------------------------------- item geometry

// Points on an item, in the frame of its root: up to 3000 mesh vertices by stride, the extreme vertex on
// each side, and extra points inside large triangles so a flat face cannot slip between vertices.
export function gather(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const verts = [], surface = new Map();
  const box = new THREE.Box3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3();
  const SPACING = 0.1;
  root.traverse(o => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, index = o.geometry.index;
    const matrices = [];
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        const m = new THREE.Matrix4(); o.getMatrixAt(i, m);
        matrices.push(inv.clone().multiply(o.matrixWorld).multiply(m));
      }
    } else matrices.push(inv.clone().multiply(o.matrixWorld));
    for (const m of matrices) {
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        verts.push(v.x, v.y, v.z); box.expandByPoint(v);
      }
      const n = index ? index.count : pos.count;
      for (let t = 0; t < n; t += 3) {
        a.fromBufferAttribute(pos, index ? index.getX(t) : t).applyMatrix4(m);
        b.fromBufferAttribute(pos, index ? index.getX(t + 1) : t + 1).applyMatrix4(m);
        c.fromBufferAttribute(pos, index ? index.getX(t + 2) : t + 2).applyMatrix4(m);
        const edge = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
        if (edge <= SPACING) continue;
        const steps = Math.min(16, Math.ceil(edge / SPACING));
        for (let i = 0; i <= steps; i++) for (let j = 0; i + j <= steps; j++) {
          const u = i / steps, w = j / steps;
          const x = a.x * (1 - u - w) + b.x * u + c.x * w, y = a.y * (1 - u - w) + b.y * u + c.y * w, z = a.z * (1 - u - w) + b.z * u + c.z * w;
          const key = Math.round(x / 0.07) + ',' + Math.round(y / 0.07) + ',' + Math.round(z / 0.07);
          if (!surface.has(key)) surface.set(key, [x, y, z]);
        }
      }
    }
  });
  const count = verts.length / 3, stride = Math.max(1, Math.ceil(count / MAX_VERTS));
  const out = [];
  for (let i = 0; i < count; i += stride) out.push(verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2]);
  const ext = [0, 0, 0, 0, 0, 0];
  for (let i = 1; i < count; i++) for (let k = 0; k < 3; k++) {
    if (verts[i * 3 + k] < verts[ext[k] * 3 + k]) ext[k] = i;
    if (verts[i * 3 + k] > verts[ext[k + 3] * 3 + k]) ext[k + 3] = i;
  }
  for (const i of ext) out.push(verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2]);
  const extra = [...surface.values()], es = Math.max(1, Math.ceil(extra.length / MAX_VERTS));
  for (let i = 0; i < extra.length; i += es) out.push(...extra[i]);
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5), centre = box.getCenter(new THREE.Vector3());
  const shrunk = new THREE.Box3(centre.clone().addScaledVector(half, -0.92), centre.clone().addScaledVector(half, 0.92));
  const corners = boxCorners(box);
  return { pts: new Float32Array(out), box, shrunk, corners };
}

function boxCorners(box) {
  const out = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) out.push(new THREE.Vector3(x, y, z));
  return out;
}

// ---------------------------------------------------------------- the tests

const tmpBox = new THREE.Box3(), tv = new THREE.Vector3(), m4 = new THREE.Matrix4(), inv4 = new THREE.Matrix4();
// the item's bounds as seen from another frame, for skipping quickly
function boundsIn(geo, m) {
  tmpBox.makeEmpty();
  for (const c of geo.corners) tmpBox.expandByPoint(tv.copy(c).applyMatrix4(m));
  return tmpBox;
}
const inside = (box, x, y, z) => Math.min(x - box.min.x, box.max.x - x, y - box.min.y, box.max.y - y, z - box.min.z, box.max.z - z);

function maxDepthInBox(pts, m, box) {
  const e = m.elements;
  let best = 0;
  for (let i = 0; i < pts.length; i += 3) {
    const px = pts[i], py = pts[i + 1], pz = pts[i + 2];
    const x = e[0] * px + e[4] * py + e[8] * pz + e[12];
    if (x <= box.min.x || x >= box.max.x) continue;
    const y = e[1] * px + e[5] * py + e[9] * pz + e[13];
    if (y <= box.min.y || y >= box.max.y) continue;
    const z = e[2] * px + e[6] * py + e[10] * pz + e[14];
    const d = inside(box, x, y, z);
    if (d > best) best = d;
  }
  return best;
}

let lidBox = null;
function lidBoxOf(bin) {
  if (lidBox) return lidBox;
  const was = bin.angle;
  bin.setLid(0);
  bin.group.updateMatrixWorld(true);
  const inv = bin.lid.matrixWorld.clone().invert(), box = new THREE.Box3(), v = new THREE.Vector3();
  bin.lid.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, m = inv.clone().multiply(o.matrixWorld);
    for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m));
  });
  bin.setLid(was);
  lidBox = box;
  return box;
}

// item vs lid, both ways round
function testLid(item, bin, s) {
  const raw = lidBoxOf(bin);
  const grown = raw.clone().expandByScalar(0.01);
  m4.copy(bin.lid.matrixWorld).invert().multiply(item.obj.matrixWorld);
  if (!boundsIn(item.geo, m4).intersectsBox(grown)) return 0;
  let depth = maxDepthInBox(item.geo.pts, m4, grown) * s;
  inv4.copy(item.obj.matrixWorld).invert().multiply(bin.lid.matrixWorld);
  const scale = item.obj.getWorldScale(new THREE.Vector3()).x;
  for (const c of boxCorners(raw)) {
    tv.copy(c).applyMatrix4(inv4);
    depth = Math.max(depth, inside(item.geo.shrunk, tv.x, tv.y, tv.z) * scale);
  }
  return depth;
}

// item vs bin wall, rim and floor, in the (squashed) bin body's own space
function testWall(item, bin, s) {
  m4.copy(bin.body.matrixWorld).invert().multiply(item.obj.matrixWorld);
  const bb = boundsIn(item.geo, m4);
  if (bb.min.y > 1.90 || bb.min.x > 1.06 * 0.95 || bb.max.x < -1.06 * 0.95 || bb.min.z > 1.06 * 0.8 || bb.max.z < -1.06 * 0.8) return 0;
  const e = m4.elements, pts = item.geo.pts;
  let best = 0;
  for (let i = 0; i < pts.length; i += 3) {
    const px = pts[i], py = pts[i + 1], pz = pts[i + 2];
    const y = e[1] * px + e[5] * py + e[9] * pz + e[13];
    if (y > 1.90) continue;
    const x = e[0] * px + e[4] * py + e[8] * pz + e[12], z = e[2] * px + e[6] * py + e[10] * pz + e[14];
    const k = lerp(BIN.taper, 1, clamp(y / BIN.h));
    const ax = Math.abs(x) / (0.95 * k), az = Math.abs(z) / (0.8 * k);
    const r = Math.pow(ax ** 5 + az ** 5, 0.2);
    if (r >= 0.90 && r <= 1.06 && y >= 0) {
      const d = Math.min((r - 0.90) * 0.8 * k, (1.06 - r) * 0.8 * k, y, 1.90 - y) * s;
      if (d > best) best = d;
    }
    if (r < 0.94 && y < 0.15) {
      const d = Math.min(0.15 - y, (0.94 - r) * 0.8 * k) * s;
      if (d > best) best = d;
    }
  }
  return best;
}

const sa = new THREE.Vector3();
function testPair(a, b) {
  m4.copy(b.obj.matrixWorld).invert().multiply(a.obj.matrixWorld);
  if (!boundsIn(a.geo, m4).intersectsBox(b.geo.shrunk)) return 0;
  return maxDepthInBox(a.geo.pts, m4, b.geo.shrunk) * b.obj.getWorldScale(sa).x;
}

function testBelt(item, belt) {
  const e = item.obj.matrixWorld.elements, pts = item.geo.pts;
  if (boundsIn(item.geo, item.obj.matrixWorld).min.y > belt.y - 0.01) return 0;
  let best = 0;
  for (let i = 0; i < pts.length; i += 3) {
    const px = pts[i], py = pts[i + 1], pz = pts[i + 2];
    const y = e[1] * px + e[5] * py + e[9] * pz + e[13];
    const d = belt.y - 0.01 - y;
    if (d <= best) continue;
    const x = e[0] * px + e[4] * py + e[8] * pz + e[12], z = e[2] * px + e[6] * py + e[10] * pz + e[14];
    if (Math.abs(x - belt.x) < belt.len / 2 && Math.abs(z - belt.z) < belt.w / 2) best = d;
  }
  return best;
}

// Collects failures, one line per (scene, item, obstacle), keeping the deepest frame.
export function createReport() {
  const map = new Map();
  const report = {
    frames: 0, tests: 0, hits: 0,
    add(scene, item, obstacle, at, depth) {
      report.hits++;
      const key = `${scene}|${item}|${obstacle}`;
      const f = map.get(key);
      if (!f) map.set(key, { scene, item, obstacle, at, depth, count: 1 });
      else { f.count++; if (depth > f.depth) { f.depth = depth; f.at = at; } }
    },
    get failures() { return [...map.values()].sort((a, b) => b.depth - a.depth); }
  };
  return report;
}

// items: [{ id, obj, geo }] already posed. bins: [{ kind, bin, s }] already posed.
export function testFrame(report, scene, at, items, bins, belt, pairs = true) {
  report.frames++;
  for (const { bin } of bins) bin.group.parent ? bin.group.parent.updateMatrixWorld(true) : bin.group.updateMatrixWorld(true);
  for (const it of items) it.obj.updateMatrixWorld(true);
  for (const it of items) {
    for (const b of bins) {
      let d = testLid(it, b.bin, b.s); report.tests++;
      if (d > TOL) report.add(scene, it.id, 'lid:' + b.bin.kind, at, d);
      d = testWall(it, b.bin, b.s); report.tests++;
      if (d > TOL) report.add(scene, it.id, 'wall:' + b.bin.kind, at, d);
    }
    if (belt) {
      const d = testBelt(it, belt); report.tests++;
      if (d > TOL) report.add(scene, it.id, 'belt', at, d);
    }
  }
  if (pairs) for (const a of items) for (const b of items) {
    if (a === b) continue;
    const d = testPair(a, b); report.tests++;
    if (d > TOL) report.add(scene, a.id, 'item:' + b.id, at, d);
  }
}

const breathe = () => new Promise(r => setTimeout(r, 0));

// ---------------------------------------------------------------- hero

function range(a, b, step) {
  const out = [], n = Math.round((b - a) / step);
  for (let i = 0; i <= n; i++) out.push(+(a + i * step).toFixed(5));
  return out;
}

// motion: { prepare(MODELS) -> items with .g and .s, pose(item, p, opts), bins(p) -> [{ angle, squash }] }
export const HERO_MOTION = { prepare: heroMotion.prepareItems, pose: heroMotion.poseItem, bins: heroMotion.binMotion };

export async function checkHero(report, motion = HERO_MOTION) {
  const { BIN_KIND, BIN_X, BIN_Z, BELT } = heroMotion;
  const bins = BIN_KIND.map((k, i) => {
    const bin = makeBin(k); bin.group.position.set(BIN_X[i], 0, BIN_Z);
    return { bin, s: 1 };
  });
  const items = motion.prepare(MODELS).map(it => {
    const geo = gather(it.g);
    return { id: it.s.m, obj: it.g, geo, it };
  });
  const samples = [...range(0, 0.695, 0.005), ...range(0.70, 1, 0.0005)];
  let n = 0;
  for (const idleT of [0, 7.3]) {
    for (const p of samples) {
      for (const item of items) motion.pose(item.it, p, { intro: 1, idleT });
      motion.bins(p).forEach(({ angle, squash }, i) => { bins[i].bin.setLid(angle); bins[i].bin.setSquash(squash); });
      testFrame(report, 'hero', p, items, bins, BELT);
      if (++n % 100 === 0) await breathe();
    }
  }
}

// ---------------------------------------------------------------- game stage

export const LAYOUTS = [{ name: 'wide', w: 1440, h: 560 }, { name: 'narrow', w: 375, h: 300 }];

// The flight the stage flies, built the same way stage.sort does.
export function stageFlight(id, L, binIndex, startYaw) {
  const item = display(id, L.itemSize);
  if (startYaw !== undefined) item.spin.rotation.y += startYaw;
  item.rig.position.set(0, TT_H + item.lift, L.turnZ);
  const rigPos = item.rig.position.clone();
  const startQ = restTurn(item);
  const at = L.bins[binIndex];
  return prepFlight({
    rig: item.rig, rigPos, startQ, behind: false,
    bin: { pos: new THREE.Vector3(at.x, 0, at.z), s: L.binS, rotY: at.rotY },
    axis: new THREE.Vector3(1, 0.3, -0.2)
  });
}

function stageBins(L) {
  return IDS.map((k, i) => {
    const bin = makeBin(k);
    const holder = new THREE.Group(); holder.add(bin.group);
    holder.position.set(L.bins[i].x, 0, L.bins[i].z);
    holder.rotation.y = L.bins[i].rotY;
    holder.scale.setScalar(L.binS);
    return { bin, s: L.binS };
  });
}

// worst case: while the item flies, the other three lids sit at 0.8 (peek plus reveal)
export async function checkStage(report, ids = Object.keys(MODELS), flightFor = stageFlight, lidFor = (t) => ({ angle: flightLid(t, STAGE_T), squash: flightSquash(t, STAGE_T), gone: t >= STAGE_T.gone }), log = () => {}, others = 0.8, name = 'stage') {
  for (const layout of LAYOUTS) {
    const L = layoutFor(layout.w, layout.h);
    const bins = stageBins(L);
    for (const [n, id] of ids.entries()) {
      for (let target = 0; target < 4; target++) {
        // two start angles of the turning item
        for (const yaw of [0, 2.2]) {
          const flight = flightFor(id, L, target, yaw);
          const geo = gather(flight.pivot);
          const item = { id, obj: flight.pivot, geo };
          for (let k = 0; k <= 240; k++) {
            const t = k / 240, lid = lidFor(t);
            if (lid.gone) break;                      // removed items are skipped
            flight.poseAt(flightU(t, STAGE_T), t);
            bins.forEach((b, i) => { b.bin.setLid(i === target ? lid.angle : others); b.bin.setSquash(i === target ? lid.squash : 0); });
            testFrame(report, `${name}:${layout.name}>${IDS[target]}`, +t.toFixed(4), [item], bins, null, false);
          }
        }
      }
      log(`stage ${layout.name} ${n + 1}/${ids.length}`);
      await breathe();
    }
  }
}

// ---------------------------------------------------------------- belt rush

const RUSH_STARTS = [RL.SPAWN_X, -2.2, 0, 2.2, RL.END_X];

// Every model into every bin from five places along the belt. The other lids stand at `others`
// (0.8 is a hovered lid, LID_OPEN a second flight in the air). The item riding behind is checked too.
export async function checkRush(report, ids = Object.keys(MODELS), others = 0.8, log = () => {}, name = 'rush') {
  const bins = RL.IDS.map((k, i) => {
    const bin = makeBin(k);
    const holder = new THREE.Group(); holder.add(bin.group);
    holder.position.set(RL.BIN_X[i], 0, RL.BIN_Z); holder.scale.setScalar(RL.BIN_S);
    return { bin, s: RL.BIN_S };
  });
  // the tallest and the widest things that can be riding behind
  const behind = ['wineBottle', 'newspaper'].filter(id => MODELS[id]).map(id => {
    const item = RL.beltItem(id);
    return { id: 'riding-' + id, obj: item.rig, geo: gather(item.rig), item };
  });
  const spacing = RL.SPEED.start * RL.GAP.start * 0.95;
  for (const [n, id] of ids.entries()) {
    for (let target = 0; target < 4; target++) {
      for (const x of RUSH_STARTS) {
        const flight = RL.rushFlight(RL.beltItem(id), x, target, new THREE.Vector3(1, 0.3, -0.2));
        const item = { id, obj: flight.pivot, geo: gather(flight.pivot) };
        for (let k = 0; k <= 240; k++) {
          const t = k / 240;
          if (t >= RUSH_T.gone) break;
          flight.poseAt(flightU(t, RUSH_T), t);
          bins.forEach((b, i) => { b.bin.setLid(i === target ? flightLid(t, RUSH_T) : others); b.bin.setSquash(i === target ? flightSquash(t, RUSH_T) : 0); });
          testFrame(report, `${name}>${RL.IDS[target]}`, +t.toFixed(4), [item], bins, RL.BELT, false);
          // the next item keeps coming while this one is in the air
          const bx = x - spacing + RL.SPEED.start * t;
          if (bx >= RL.SPAWN_X && k % 3 === 0) for (const other of behind) {
            RL.standOnBelt(other.item, bx); other.obj.updateMatrixWorld(true); item.obj.updateMatrixWorld(true);
            report.tests += 2;
            const d = Math.max(testPair(item, other), testPair(other, item));
            if (d > TOL) report.add(`${name}>${RL.IDS[target]}`, id, 'item:' + other.id, +t.toFixed(4), d);
          }
        }
      }
    }
    // resting on the belt, and off the end
    const rider = RL.beltItem(id);
    const item = { id, obj: rider.rig, geo: gather(rider.rig) };
    bins.forEach(b => { b.bin.setLid(0); b.bin.setSquash(0); });
    for (let k = 0; k <= 60; k++) {
      rider.rig.rotation.z = 0;
      const tip = RL.fallPose(rider, RL.END_X, k / 60);
      rider.rig.rotation.z = tip;
      testFrame(report, `${name}:fall`, k / 60, [item], bins, RL.BELT, false);
    }
    log(`${name} ${n + 1}/${ids.length}`);
    await breathe();
  }
}

// ---------------------------------------------------------------- self test: the checker must see bad paths

export async function selfTest(say) {
  const ids = ['sodaCan', 'cardboardBox', 'wineBottle', 'newspaper'];
  const results = [];
  const run = async (label, fn) => {
    const report = createReport();
    await fn(report);
    const worst = report.failures[0];
    results.push(report.failures.length > 0);
    say(`self test, ${label}: ${report.failures.length ? 'caught' : 'MISSED'} (${report.failures.length} failure lines, ${report.hits} hits${worst ? `, deepest ${worst.depth.toFixed(3)} ${worst.item} -> ${worst.obstacle}` : ''})`);
  };
  // a straight line from the turntable to where the item rests goes through the front wall
  await run('straight line into the bin', report => checkStage(report, ids, (id, L, i, yaw) => {
    const flight = stageFlight(id, L, i, yaw);
    const from = flight.plan.at(0).pos.clone(), to = flight.plan.R.clone();
    const posed = flight.poseAt;
    return { pivot: flight.pivot, poseAt: u => { posed(u); flight.pivot.position.copy(from).lerp(to, Math.min(1, u / 0.92)); } };
  }));
  await run('the right path with the lid left shut', report => checkStage(report, ids, stageFlight, t => ({ angle: 0, squash: 0, gone: t >= STAGE_T.gone })));
  await run('hero with every lid held shut', report => checkHero(report, { ...HERO_MOTION, bins: () => [0, 1, 2, 3].map(() => ({ angle: 0, squash: 0 })) }));
  return results.every(Boolean);
}

// ---------------------------------------------------------------- colour audit

const BIN_TOKENS = { recycle: '#1f5eff', compost: '#2e9a4f', trash: '#5b636b', dropoff: '#e2463a' };
const NEAR = 0.10;

// colour components in linear light
function oklab(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const TOKEN_LAB = Object.entries(BIN_TOKENS).map(([k, hex]) => { const c = new THREE.Color(hex); return [k, oklab(c.r, c.g, c.b)]; });
function nearest(color) {
  const lab = oklab(color.r, color.g, color.b);
  let best = ['', Infinity];
  for (const [k, t] of TOKEN_LAB) {
    const d = Math.hypot(lab[0] - t[0], lab[1] - t[1], lab[2] - t[2]);
    if (d < best[1]) best = [k, d];
  }
  return best;
}

// Every item material: its own colour, its vertex colours, and any printed colour covering over 3% of a label.
export function auditColours(ids = Object.keys(MODELS)) {
  const offenders = new Map();
  let materials = 0;
  const c = new THREE.Color(), texSeen = new Map();
  const note = (id, what, color, [bin, d]) => {
    const key = `${id}|${what}|#${color.getHexString()}`;
    if (!offenders.has(key)) offenders.set(key, { item: id, what, colour: '#' + color.getHexString(), near: bin, distance: +d.toFixed(3) });
  };
  for (const id of ids) {
    MODELS[id]().traverse(o => {
      if (!o.isMesh) return;
      for (const mat of [].concat(o.material)) {
        materials++;
        if (mat.vertexColors && o.geometry.attributes.color) {
          const a = o.geometry.attributes.color;
          for (let i = 0; i < a.count; i++) {
            c.setRGB(a.getX(i), a.getY(i), a.getZ(i)).multiply(mat.color);
            const n = nearest(c);
            if (n[1] < NEAR) note(id, 'vertex', c, n);
          }
        } else if (mat.map && mat.map.image && mat.map.image.getContext) {
          const img = mat.map.image;
          if (!texSeen.has(mat.map)) {
            const data = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
            const buckets = new Map();
            let opaque = 0;
            for (let i = 0; i < data.length; i += 4 * 3) {
              if (data[i + 3] < 200) continue;
              opaque++;
              const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
              buckets.set(key, (buckets.get(key) || 0) + 1);
            }
            const list = [];
            for (const [key, count] of buckets) if (count > opaque * 0.03) list.push(key);
            texSeen.set(mat.map, list);
          }
          for (const key of texSeen.get(mat.map)) {
            c.setRGB((((key >> 10) & 31) * 8 + 4) / 255, (((key >> 5) & 31) * 8 + 4) / 255, ((key & 31) * 8 + 4) / 255, THREE.SRGBColorSpace).multiply(mat.color);
            const n = nearest(c);
            if (n[1] < NEAR) note(id, 'print', c, n);
          }
        } else {
          const n = nearest(mat.color);
          if (n[1] < NEAR) note(id, 'material', mat.color, n);
        }
      }
    });
  }
  return { materials, offenders: [...offenders.values()] };
}

// the lid bounds written into flight.js must cover the real mesh
export function checkLidBox() {
  const b = lidBoxOf(makeBin('recycle'));
  const ok = b.min.y >= LID_BOX.y[0] - 0.003 && b.max.y <= LID_BOX.y[1] + 0.003 && b.min.z >= LID_BOX.z[0] - 0.003 && b.max.z <= LID_BOX.z[1] + 0.003;
  return { ok, mesh: { y: [+b.min.y.toFixed(4), +b.max.y.toFixed(4)], z: [+b.min.z.toFixed(4), +b.max.z.toFixed(4)] }, flight: LID_BOX };
}

export function triangleCounts(ids = Object.keys(MODELS)) {
  return Object.fromEntries(ids.map(id => {
    let n = 0;
    MODELS[id]().traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry;
      n += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    });
    return [id, Math.round(n)];
  }));
}

// ---------------------------------------------------------------- the page

async function run() {
  const out = document.getElementById('out');
  const query = new URLSearchParams(location.search);
  const only = query.get('only');
  const want = name => !only || only.split(',').includes(name);
  const lines = [];
  const say = s => { lines.push(s); out.textContent = lines.join('\n'); };
  const status = s => { out.textContent = lines.join('\n') + '\n' + s; document.title = s; };
  const started = performance.now();
  const report = createReport();

  const lid = checkLidBox();
  say(`lid bounds ${lid.ok ? 'ok' : 'MISMATCH'} ${JSON.stringify(lid.mesh)}`);
  const scenes = {};
  const mark = name => { scenes[name] = { frames: report.frames, tests: report.tests, hits: report.hits }; };
  const diff = (a, b) => `frames=${b.frames - a.frames} tests=${b.tests - a.tests} hits=${b.hits - a.hits}`;

  async function scene(name, fn) {
    if (!want(name)) return;
    const before = { frames: report.frames, tests: report.tests, hits: report.hits };
    status(`checking ${name}...`);
    await fn();
    mark(name);
    say(`${name}: ${diff(before, scenes[name])}`);
  }
  await scene('hero', () => checkHero(report));
  await scene('stage', () => checkStage(report, undefined, undefined, undefined, status));
  await scene('rush', () => checkRush(report, undefined, 0.8, status));
  await scene('rush2', () => checkRush(report, undefined, RUSH_T.lid, status, 'rush2'));
  const missing = ITEMS.filter(i => !MODELS[i.model]).map(i => i.id);
  say(`item models: ${ITEMS.length - missing.length} of ${ITEMS.length} items have a model${missing.length ? ', missing ' + missing.join(' ') : ''}`);
  let caught = true;
  if (query.get('selftest') === '1') caught = await selfTest(say);

  let colours = null;
  if (want('colours')) {
    colours = auditColours();
    say(`colour audit: ${colours.materials} materials, ${colours.offenders.length} offenders`);
    for (const o of colours.offenders) say('  ' + JSON.stringify(o));
  }

  const failures = report.failures;
  const pass = failures.length === 0 && lid.ok && missing.length === 0 && caught && (!colours || colours.offenders.length === 0);
  say('');
  say(`${pass ? 'PASS' : 'FAIL'} frames=${report.frames} tests=${report.tests} failures=${failures.length} tolerance=${TOL} models=${Object.keys(MODELS).length} seconds=${((performance.now() - started) / 1000).toFixed(0)}`);
  for (const f of failures.slice(0, 200)) say(`  ${f.scene} ${f.item} -> ${f.obstacle} at ${f.at} depth ${f.depth.toFixed(3)} (${f.count} frames)`);
  document.title = pass ? 'PASS' : 'FAIL';
  window.__collide = { pass, frames: report.frames, tests: report.tests, failures, colours, lid };
}

if (document.getElementById('out')) run().catch(e => { document.getElementById('out').textContent += '\nERROR ' + (e.stack || e.message); window.__collide = { pass: false, error: String(e.stack || e) }; });
