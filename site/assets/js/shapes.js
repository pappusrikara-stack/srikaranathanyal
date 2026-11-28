// Small geometry and drawing helpers shared by the hand-built models and the kit.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, DISPLAY_FONT, clamp } from './world.js';

export function mesh(geo, mat, cast = true) {
  const x = new THREE.Mesh(geo, mat);
  x.castShadow = cast && !(mat.transparent);
  x.receiveShadow = true;
  return x;
}
export const rbox = (w, h, d, r = 0.06, seg = 3) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.max(0.001, Math.min(r, Math.min(w, h, d) / 2 - 0.002)));
export const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
export const cyl = (rt, rb, h, seg = 32, open = false, start = 0) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open, start);
export const flatRing = (r, t, seg = 40) => new THREE.TorusGeometry(r, t, 10, seg).rotateX(Math.PI / 2);

// Average the normals of vertices that share a position, so seams and face joins disappear.
export function smoothNormals(geo) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, map = new Map(), keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
    keys.push(k);
    let s = map.get(k);
    if (!s) map.set(k, s = [0, 0, 0]);
    s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i);
  }
  for (let i = 0; i < p.count; i++) {
    const s = map.get(keys[i]), l = Math.hypot(...s) || 1;
    n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
  }
  return geo;
}

export function deform(geo, fn) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v, i); p.setXYZ(i, v.x, v.y, v.z); }
  p.needsUpdate = true;
  return geo;
}

// A finely divided rounded box that can still be bent. Keeps BoxGeometry's six material groups.
export function softBox(w, h, d, r, sx, sy, sz, bend) {
  const geo = new THREE.BoxGeometry(w, h, d, sx, sy, sz);
  const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r, q = new THREE.Vector3();
  deform(geo, v => {
    q.set(clamp(v.x, -ix, ix), clamp(v.y, -iy, iy), clamp(v.z, -iz, iz));
    v.sub(q);
    if (v.lengthSq() > 1e-10) v.setLength(r);
    v.add(q);
    if (bend) bend(v);
  });
  return smoothNormals(geo);
}

export function colorize(geo, fn) {
  const p = geo.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(fn(v, i)); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

export function text(x, str, cx, cy, size, fill, { shadow, maxW, weight = 800, spacing = 0 } = {}) {
  x.font = `${weight} ${size}px ${DISPLAY_FONT}`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if ('letterSpacing' in x) x.letterSpacing = spacing + 'px';
  const w = x.measureText(str).width;
  const k = maxW && w > maxW ? maxW / w : 1;
  x.save(); x.translate(cx, cy); x.scale(k, 1);
  if (shadow) { x.fillStyle = shadow; x.fillText(str, size * 0.05, size * 0.07); }
  x.fillStyle = fill; x.fillText(str, 0, 0);
  x.restore();
}

// A printed sleeve around a can or bottle. u = 0.5 faces +z.
export function sleeve(r, h, tex, o = {}) {
  return mesh(cyl(r, r, h, 48, true, Math.PI), M.std('#ffffff', { map: tex, roughness: 0.38, ...o }));
}
