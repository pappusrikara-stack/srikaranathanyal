// Hand-built toy models. Every item builder returns a THREE.Group that rests on y = 0.
// Item decoration uses only the ITEM palette, so nothing on an item points to a bin.
import * as THREE from 'three';
import {
  COLORS, ITEM, M, glassMesh, mergeStatic, labelTexture, roundRect, aoDecal,
  clamp, lerp, smooth, hash, rng
} from './world.js';
import { mesh, rbox, lathe, at, cyl, flatRing, smoothNormals, deform, softBox, colorize, text, sleeve } from './shapes.js';
import { KIT, RECIPES } from './kit.js';

export { measure, disposeTree, COLORS } from './world.js';

// ---------------------------------------------------------------- items

function sodaCan() {
  const g = new THREE.Group();
  const alu = M.metal('#dfe5ea');
  g.add(mesh(lathe([[0, 0.04], [0.28, 0.0], [0.33, 0.0], [0.38, 0.08], [0.38, 0.88], [0.35, 0.96], [0.31, 1.0], [0.3, 1.025], [0.28, 1.025], [0.27, 0.99], [0, 0.985]], 48), alu));
  const tex = labelTexture('lab-soda', 1024, 288, (x, w, h) => {
    x.fillStyle = ITEM.berry; x.fillRect(0, 0, w, h);
    x.fillStyle = ITEM.tangerine; x.beginPath(); x.moveTo(0, h * 0.74);
    for (let i = 0; i <= w; i += 8) x.lineTo(i, h * 0.74 + Math.sin(i / w * Math.PI * 4) * 22);
    x.lineTo(w, h); x.lineTo(0, h); x.fill();
    x.fillStyle = ITEM.cream;
    for (const [bx, by, br] of [[250, 60, 15], [286, 110, 8], [230, 140, 6], [776, 70, 12], [742, 130, 7], [800, 150, 9]]) { x.beginPath(); x.arc(bx, by, br, 0, 7); x.fill(); }
    for (const cx of [0, w / 2, w]) text(x, 'FIZZ', cx, h * 0.43, 150, ITEM.cream, { shadow: 'rgba(60,10,40,.45)' });
  });
  g.add(at(sleeve(0.384, 0.74, tex, { metalness: 0.25, roughness: 0.32 }), 0, 0.48, 0));
  g.add(at(mesh(flatRing(0.292, 0.022), alu), 0, 1.025, 0));
  const tab = M.metal('#c4ccd3', { roughness: 0.35 });
  g.add(at(mesh(rbox(0.2, 0.026, 0.1, 0.012), tab), 0.01, 1.01, 0));
  g.add(at(mesh(flatRing(0.048, 0.016, 18), tab), 0.1, 1.015, 0));
  g.add(at(mesh(rbox(0.1, 0.012, 0.07, 0.006), M.std('#3a4146', { metalness: 0.6, roughness: 0.4 })), -0.14, 0.992, 0));
  return g;
}

function plasticBag() {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.5, 0.55, 1.1, 64, 30, true, Math.PI);
  const sx = [], base = 0.55;
  deform(geo, v => {
    const t = (v.y + base) / 1.1;                      // 0 bottom, 1 top
    const belly = Math.sin(Math.PI * clamp(t * 0.92 + 0.04));
    v.z *= 0.4 * (0.9 + 0.5 * belly);
    v.x *= 1 + 0.16 * belly;
    // flat bottom seam
    if (v.y < -0.4) { const k = smooth(-v.y, 0.4, 0.55); v.z *= 1 - k * 0.92; v.x *= 1 + k * 0.03; }
    // pinched top, except at the two handle corners
    const top = smooth(v.y, 0.16, 0.55);
    const near = Math.exp(-Math.pow((Math.abs(v.x) - 0.4) / 0.13, 2));
    v.z *= 1 - top * (0.9 - near * 0.34);
    v.y -= 0.24 * top * top * Math.max(0, 1 - Math.pow(v.x / 0.36, 2));
    v.y += 0.07 * top * near;
    sx.push(v.x);
  });
  smoothNormals(geo);
  const nrm = geo.attributes.normal;
  deform(geo, (v, i) => {
    const edge = smooth(v.y, -0.55, -0.4);
    const k = edge * 0.036 * (Math.sin(9 * v.y + 3 * v.x) + 0.6 * Math.sin(13 * v.x - 5 * v.y) + 0.5 * (hash(Math.round(v.x * 22) * 7 + Math.round(v.y * 22) * 13 + Math.round(v.z * 22)) - 0.5));
    v.x += nrm.getX(i) * k; v.y += nrm.getY(i) * k; v.z += nrm.getZ(i) * k;
  });
  smoothNormals(geo);
  const tex = labelTexture('lab-bag', 512, 256, (x, w, h) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#cabdf8'; x.fillRect(0, h * 0.52, w, h * 0.1);
    x.fillStyle = '#ded6fb'; x.fillRect(0, h * 0.66, w, h * 0.035);
    // soft creases
    const r = rng(41);
    x.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const dark = r() > 0.45;
      const a = r() * w, b = r() * h, c = a + (r() - 0.5) * 80, d = b + (r() - 0.5) * 110;
      x.strokeStyle = dark ? 'rgba(126,148,176,.34)' : 'rgba(255,255,255,.95)'; x.lineWidth = 1 + r() * 2.6;
      x.beginPath(); x.moveTo(a, b); x.lineTo((a + c) / 2 + (r() - 0.5) * 18, (b + d) / 2); x.lineTo(c, d); x.stroke();
    }
    // side gussets
    for (const u of [0.25, 0.75]) { const g = x.createLinearGradient(w * u - 22, 0, w * u + 22, 0); g.addColorStop(0, 'rgba(140,160,190,0)'); g.addColorStop(0.5, 'rgba(140,160,190,.45)'); g.addColorStop(1, 'rgba(140,160,190,0)'); x.fillStyle = g; x.fillRect(w * u - 22, 0, 44, h); }
  });
  const film = M.film({ map: tex, color: '#edf3f8', opacity: 0.9, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const bag = mesh(geo, film); bag.position.y = base; bag.castShadow = true; bag.userData.body = true; g.add(bag);
  const hm = M.film({ color: '#eef2f7', opacity: 0.97 });
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const a = Math.PI * i / 18;
      pts.push(new THREE.Vector3(s * 0.38 - Math.cos(a) * 0.135 + s * Math.sin(a) * 0.05, 0.99 + Math.sin(a) * 0.4, 0));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.027, 10);
    tube.scale(1, 1, 3.2);
    const h = mesh(tube, hm); h.castShadow = true; g.add(h);
  }
  return g;
}

// One flap of peel: a thick, cupped strip that follows a curve in its own (radius, height) plane.
function peelPetal(profile, widths, twist, mats) {
  const curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const NT = 30, NS = 12, TH = 0.026;
  const width = t => { const k = t * (widths.length - 1), i = Math.min(widths.length - 2, Math.floor(k)); return lerp(widths[i], widths[i + 1], k - i); };
  const row = (t, s, side) => {
    const c = curve.getPoint(t), tan = curve.getTangent(t);
    const nx = -tan.y, ny = tan.x;                       // points out of the skin side
    const w = width(t) / 2;
    const cup = -w * 0.62 * s * s;
    const roll = twist * t * s * w;
    const thick = side * TH * (1 - 0.7 * Math.pow(Math.abs(s), 4));
    return [c.x + nx * (cup + thick + roll), c.y + ny * (cup + thick + roll), s * w];
  };
  const sheet = (side, flip) => {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= NT; i++) for (let j = 0; j <= NS; j++) {
      const t = i / NT, s = j / NS * 2 - 1;
      pos.push(...row(t, s, side)); uv.push(j / NS, t);
    }
    for (let i = 0; i < NT; i++) for (let j = 0; j < NS; j++) {
      const a = i * (NS + 1) + j, b = a + NS + 1;
      if (flip) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  };
  const g = new THREE.Group();
  g.add(mesh(sheet(1, false), mats.skin), mesh(sheet(-1, true), mats.pith));
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= NT; i++) { const t = i / NT; pts.push(new THREE.Vector3(...row(t, s, 0))); }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), NT * 2, 0.017, 6), mats.edge));
  }
  const tip = mesh(new THREE.SphereGeometry(0.04, 10, 8), mats.tip);
  tip.position.set(...row(1, 0, 0)); tip.scale.set(1.2, 0.8, 1.1); g.add(tip);
  return g;
}

function bananaPeel() {
  const g = new THREE.Group();
  const tex = labelTexture('lab-banana', 256, 256, (x, w, h) => {
    x.fillStyle = '#f9c932'; x.fillRect(0, 0, w, h);
    const grd = x.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, 'rgba(214,150,20,.35)'); grd.addColorStop(0.5, 'rgba(255,224,90,.25)'); grd.addColorStop(1, 'rgba(214,150,20,.35)');
    x.fillStyle = grd; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(196,140,26,.5)'; x.lineWidth = 3;
    for (const u of [0.3, 0.7]) { x.beginPath(); x.moveTo(w * u, 0); x.lineTo(w * u, h); x.stroke(); }
    const r = rng(8);
    for (let i = 0; i < 70; i++) {
      x.fillStyle = `rgba(112,68,22,${0.35 + r() * 0.5})`;
      x.beginPath(); x.ellipse(r() * w, r() * h, 1.2 + r() * 3.4, 1 + r() * 2.2, r() * 3, 0, 7); x.fill();
    }
  });
  const mats = {
    skin: M.std('#ffffff', { map: tex, roughness: 0.46, side: THREE.DoubleSide }),
    pith: M.std('#f7ecc4', { roughness: 0.85, side: THREE.DoubleSide }),
    edge: M.std('#f4e5ae', { roughness: 0.8 }),
    tip: M.std('#4a3016', { roughness: 0.8 })
  };
  const petals = [
    // angle, profile, widths, twist
    [0.25, [[0.06, 0.5], [0.25, 0.5], [0.42, 0.24], [0.6, 0.08], [0.86, 0.07], [1.0, 0.2], [0.93, 0.34]], [0.26, 0.4, 0.42, 0.32, 0.1], 0.25],
    [1.9, [[0.06, 0.5], [0.23, 0.46], [0.36, 0.2], [0.54, 0.07], [0.8, 0.05], [1.02, 0.09]], [0.26, 0.4, 0.4, 0.28, 0.07], -0.35],
    [3.35, [[0.06, 0.5], [0.24, 0.48], [0.4, 0.2], [0.56, 0.07], [0.83, 0.05], [0.98, 0.15]], [0.26, 0.4, 0.38, 0.28, 0.08], 0.3],
    [4.85, [[0.06, 0.5], [0.27, 0.5], [0.46, 0.27], [0.62, 0.09], [0.88, 0.09], [0.95, 0.27], [0.82, 0.36]], [0.26, 0.4, 0.42, 0.3, 0.1], -0.2]
  ];
  for (const [a, prof, wid, tw] of petals) {
    const p = peelPetal(prof, wid, tw, mats);
    p.rotation.y = a; p.position.y = 0.03;
    g.add(p);
  }
  const knuckle = mesh(lathe([[0, 0.4], [0.14, 0.43], [0.165, 0.52], [0.14, 0.6], [0.095, 0.67], [0.075, 0.72], [0, 0.72]], 24), M.std('#f6c540', { roughness: 0.48 }));
  g.add(knuckle);
  const stem = mesh(cyl(0.05, 0.075, 0.24, 12), M.std('#b58a3c', { roughness: 0.7 })); stem.position.set(0.025, 0.8, 0); stem.rotation.z = -0.24; g.add(stem);
  const cap = mesh(cyl(0.045, 0.054, 0.07, 12), mats.tip); cap.position.set(0.057, 0.93, 0); cap.rotation.z = -0.24; g.add(cap);
  const wrap = new THREE.Group(); g.rotation.y = 0.4; wrap.add(g);
  return wrap;
}

function batteryAA() {
  const g = new THREE.Group();
  const tex = labelTexture('lab-battery', 512, 512, (x, w, h) => {
    x.fillStyle = ITEM.charcoal; x.fillRect(0, 0, w, h);
    x.fillStyle = ITEM.tangerine; x.fillRect(0, 0, w, h * 0.43);
    x.fillStyle = ITEM.sunflower; x.fillRect(0, h * 0.43, w, h * 0.035);
    for (const cx of [0, w / 2, w]) {
      x.fillStyle = ITEM.cream;
      x.fillRect(cx - 46, h * 0.21 - 13, 92, 26); x.fillRect(cx - 13, h * 0.21 - 46, 26, 92);
      x.save(); x.translate(cx, h * 0.69); x.scale(0.82, 1.25); text(x, '1.5V', 0, 0, 128, ITEM.cream, { maxW: 260 }); x.restore();
    }
  });
  g.add(at(sleeve(0.205, 0.82, tex, { roughness: 0.3, metalness: 0.2 }), 0, 0.44, 0));
  const steel = M.metal('#d6dde3', { roughness: 0.26 });
  g.add(mesh(lathe([[0, 0], [0.17, 0], [0.2, 0.012], [0.2, 0.034], [0, 0.034]], 32), steel));
  g.add(mesh(lathe([[0.205, 0.848], [0.19, 0.868], [0.15, 0.875], [0.09, 0.878], [0.085, 0.94], [0.065, 0.955], [0, 0.955]], 32), steel));
  g.add(at(mesh(flatRing(0.2, 0.014), M.std(ITEM.charcoal, { roughness: 0.4 })), 0, 0.848, 0));
  return g;
}

function cardboardBox() {
  const g = new THREE.Group();
  const kraft = M.paper('#c9965f'), dark = M.paper('#ac7b47');
  const edgeTex = labelTexture('lab-flute', 256, 32, (x, w, h) => {
    x.fillStyle = '#b9854f'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#7d5226'; x.lineWidth = 3; x.beginPath();
    for (let i = 0; i <= w; i += 2) { const y = h / 2 + Math.sin(i / 5) * 8; i ? x.lineTo(i, y) : x.moveTo(i, y); }
    x.stroke();
  });
  g.add(at(mesh(rbox(1.7, 0.13, 1.25, 0.035), kraft), 0, 0.065, 0));
  const flute = mesh(new THREE.PlaneGeometry(1.62, 0.075), M.std('#ffffff', { map: edgeTex, roughness: 1 }), false);
  flute.position.set(0, 0.065, 0.628); g.add(flute);
  const flap = mesh(rbox(0.8, 0.075, 1.24, 0.03), kraft);
  flap.position.set(0.47, 0.165, 0); flap.rotation.z = 0.075; g.add(flap);
  const flap2 = mesh(rbox(0.56, 0.062, 0.64, 0.03), dark);
  flap2.position.set(-0.52, 0.17, -0.27); flap2.rotation.set(0.05, 0.2, -0.06); g.add(flap2);
  for (const z of [-0.22, 0.26]) g.add(at(mesh(rbox(0.9, 0.018, 0.026, 0.006), M.std('#8d6034', { roughness: 1 })), -0.34, 0.134, z));
  const tape = mesh(rbox(0.18, 0.018, 1.23, 0.006), M.std('#e6c98f', { roughness: 0.35 })); tape.position.set(0.04, 0.14, 0); g.add(tape);
  g.add(at(mesh(rbox(0.18, 0.12, 0.018, 0.006), M.std('#e6c98f', { roughness: 0.35 })), 0.04, 0.08, 0.629));
  return g;
}

function foamBox() {
  const g = new THREE.Group();
  const foam = M.foam();
  const well = M.std('#d9d3c0', { roughness: 1 });
  const taper = v => { const k = 1 - 0.09 * smooth(-v.y, -0.19, 0.19); v.x *= k; v.z *= k; };
  g.add(at(mesh(softBox(1.4, 0.38, 0.95, 0.12, 24, 8, 18, taper), foam), 0, 0.19, 0));
  g.add(at(mesh(rbox(1.52, 0.05, 1.07, 0.024), foam), 0, 0.38, 0));
  g.add(at(mesh(rbox(1.24, 0.02, 0.8, 0.01), well), 0, 0.408, 0));
  for (const x of [-0.24, 0.3]) g.add(at(mesh(rbox(0.035, 0.05, 0.78, 0.016), foam), x, 0.425, 0));
  const pivot = new THREE.Group(); pivot.position.set(0, 0.42, -0.52); pivot.rotation.x = -0.62;
  const lidGeo = softBox(1.4, 0.3, 0.95, 0.12, 28, 8, 20, v => {
    if (v.y > 0) v.y += 0.09 * Math.max(0, 1 - Math.pow(v.x / 0.7, 2)) * Math.max(0, 1 - Math.pow(v.z / 0.475, 2));
    const k = 1 - 0.07 * smooth(v.y, -0.15, 0.2); v.x *= k; v.z *= k;
  });
  pivot.add(at(mesh(lidGeo, foam), 0, 0.17, 0.53));
  pivot.add(at(mesh(rbox(1.52, 0.05, 1.07, 0.024), foam), 0, 0.025, 0.535));
  pivot.add(at(mesh(rbox(1.2, 0.018, 0.76, 0.008), well), 0, -0.006, 0.53));
  for (const x of [-0.3, 0, 0.3]) pivot.add(at(mesh(rbox(0.09, 0.025, 0.4, 0.012), foam), x, 0.318 + (x ? 0 : 0.012), 0.52));
  pivot.add(at(mesh(rbox(0.26, 0.055, 0.15, 0.025), foam), 0, 0.02, 1.1));
  g.add(pivot);
  g.add(at(mesh(rbox(0.3, 0.07, 0.05, 0.022), well), 0, 0.32, 0.52));
  return g;
}

function glassJar() {
  const g = new THREE.Group();
  const prof = [[0, 0.02], [0.36, 0.01], [0.45, 0.07], [0.47, 0.17], [0.47, 0.68], [0.43, 0.79], [0.34, 0.86], [0.31, 0.89], [0.31, 0.97], [0.33, 0.99]];
  g.add(glassMesh(lathe(prof, 48), '#e4f3ee', { opacity: 0.2 }));
  g.add(glassMesh(cyl(0.4, 0.38, 0.07, 40).translate(0, 0.06, 0), '#cfeae0', { opacity: 0.35, inner: false }));
  for (const y of [0.9, 0.94]) g.add(glassMesh(flatRing(0.325, 0.014).translate(0, y, 0), '#e4f3ee', { opacity: 0.45, inner: false }));
  const sheen = mesh(rbox(0.045, 0.46, 0.012, 0.005), M.std('#ffffff', { transparent: true, opacity: 0.7, roughness: 0.2 }), false);
  sheen.position.set(-0.3, 0.43, 0.372); sheen.rotation.y = -0.66; g.add(sheen);
  const gold = M.metal('#e9bd4f', { roughness: 0.32 });
  g.add(mesh(lathe([[0, 0.98], [0.35, 0.98], [0.365, 0.995], [0.365, 1.1], [0.345, 1.125], [0.31, 1.13], [0.29, 1.12], [0, 1.125]], 48), gold));
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2;
    const k = mesh(rbox(0.018, 0.085, 0.02, 0.008, 1), gold, false);
    k.position.set(Math.sin(a) * 0.368, 1.045, Math.cos(a) * 0.368); k.rotation.y = a; g.add(k);
  }
  return g;
}

function napkin() {
  const g = new THREE.Group();
  const tex = labelTexture('lab-napkin', 512, 512, (x, w, h) => {
    x.fillStyle = '#f8f4ea'; x.fillRect(0, 0, w, h);
    // pressed creases, light on one side and shaded on the other
    const crease = (a, b, c, d, wd) => {
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(170,150,116,.34)'; x.lineWidth = wd; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = wd * 0.7; x.beginPath(); x.moveTo(a + wd * 0.7, b + wd * 0.4); x.lineTo(c + wd * 0.7, d + wd * 0.4); x.stroke();
    };
    crease(w / 2, 4, w / 2, h - 4, 7); crease(4, h / 2, w - 4, h / 2, 7);
    const r = rng(23);
    for (let i = 0; i < 22; i++) { const a = r() * w, b = r() * h; crease(a, b, a + (r() - 0.5) * 150, b + (r() - 0.5) * 150, 2 + r() * 3); }
    // embossed border
    x.strokeStyle = '#d5c9ae'; x.lineWidth = 8; x.setLineDash([2, 15]); x.lineCap = 'round';
    for (const m of [24, 46]) x.strokeRect(m, m, w - m * 2, h - m * 2);
    x.setLineDash([]);
    // used: sauce smears, grease and crumbs
    const blot = (cx, cy, rx, ry, a, col) => {
      x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
      const gr = x.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.72, `rgba(${col},${a * 0.8})`); gr.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = gr; x.beginPath();
      for (let i = 0; i <= 28; i++) { const t = i / 28 * Math.PI * 2, k = 0.8 + 0.32 * r(); x.lineTo(Math.cos(t) * rx * k, Math.sin(t) * rx * k); }
      x.fill(); x.restore();
    };
    blot(318, 322, 92, 62, 0.95, '150,66,34'); blot(360, 286, 44, 38, 0.8, '166,82,40'); blot(262, 372, 38, 24, 0.75, '150,70,36');
    blot(168, 188, 62, 48, 0.42, '188,140,74'); blot(380, 150, 34, 26, 0.4, '188,140,74');
    x.strokeStyle = 'rgba(154,70,36,.7)'; x.lineWidth = 15; x.beginPath(); x.moveTo(250, 250); x.quadraticCurveTo(296, 214, 372, 232); x.stroke();
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(122,76,36,${0.4 + r() * 0.45})`; x.beginPath(); x.arc(200 + r() * 230, 200 + r() * 230, 1.5 + r() * 3.5, 0, 7); x.fill(); }
  });
  const paper = M.paper('#ffffff', { map: tex, side: THREE.DoubleSide, bumpScale: 0.5 });
  const crumple = (x, z) => 0.055 * Math.sin(5 * x + 0.6) * Math.cos(3.4 * z) + 0.038 * Math.cos(7 * z + 1) + 0.022 * Math.sin(13 * x + 9 * z) + 0.02 * Math.sin(8 * x - 11 * z + 2);
  const ply = (lift, mat) => {
    const geo = new THREE.PlaneGeometry(1.15, 1.15, 40, 40).rotateX(-Math.PI / 2);
    deform(geo, v => {
      const nx = v.x / 0.575, nz = v.z / 0.575;
      const k = 1 - 0.05 * Math.max(0, 1 - Math.abs(nx)) * Math.abs(nz);
      v.y = 0.12 + lift + crumple(v.x, v.z) + 0.11 * Math.pow(Math.abs(nx * nz), 1.6) + 0.05 * Math.max(0, 1 - Math.abs(nx) * 5);
      v.x *= k; v.z *= 1 - 0.04 * Math.max(0, 1 - Math.abs(nz)) * Math.abs(nx);
    });
    geo.computeVertexNormals();
    return mesh(geo, mat);
  };
  const lower = ply(-0.05, M.paper('#e6dcc6', { side: THREE.DoubleSide }));
  lower.rotation.y = 0.13; g.add(lower);
  g.add(ply(0, paper));
  // one corner folded back over itself
  const pos = [], uv = [];
  const A = [-0.575, 0.0], B = [0.0, -0.575], C = [-0.13, -0.13];
  const N = 10;
  const pt = (i, j) => {
    const a = i / N, b = j / N;
    const mx = A[0] + (B[0] - A[0]) * a, mz = A[1] + (B[1] - A[1]) * a, k = b * (1 - Math.abs(2 * a - 1));
    const x = mx + (C[0] - (A[0] + B[0]) / 2) * k, z = mz + (C[1] - (A[1] + B[1]) / 2) * k;
    return [x, 0.15 + crumple(x, z) + 0.07 * b + 0.11 * Math.pow(Math.abs(x * z) / 0.33, 1.6) * (1 - b), z];
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    for (const [u, v] of [[i, j], [i, j + 1], [i + 1, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) {
      pos.push(...pt(u, v)); uv.push(0.04 + u / N * 0.18, 0.04 + v / N * 0.18);
    }
  }
  const fold = new THREE.BufferGeometry();
  fold.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fold.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  smoothNormals(fold);
  g.add(mesh(fold, M.paper('#efe6d1', { side: THREE.DoubleSide, bumpScale: 0.5 })));
  g.rotation.y = 0.4;
  const wrap = new THREE.Group(); wrap.add(g);
  const box = new THREE.Box3().setFromObject(wrap, true);
  g.position.y = -box.min.y;
  return wrap;
}

function steelCan() {
  const g = new THREE.Group();
  const steel = M.metal('#c9d0d6', { roughness: 0.3 });
  const prof = [[0, 0.03], [0.36, 0.03], [0.375, 0.0], [0.41, 0.0], [0.42, 0.035], [0.4, 0.065]];
  for (const y of [0.1, 0.14, 0.8, 0.84]) prof.push([0.4, y - 0.018], [0.414, y], [0.4, y + 0.018]);
  prof.push([0.4, 0.9], [0.425, 0.93], [0.428, 0.955], [0.4, 0.972], [0.38, 0.955], [0.375, 0.92], [0, 0.92]);
  g.add(mesh(lathe(prof, 48), steel));
  g.add(at(mesh(flatRing(0.27, 0.01), steel), 0, 0.922, 0));
  g.add(at(mesh(flatRing(0.15, 0.008), steel), 0, 0.922, 0));
  const tex = labelTexture('lab-soup', 1024, 224, (x, w, h) => {
    x.fillStyle = ITEM.cream; x.fillRect(0, 0, w, h);
    x.fillStyle = ITEM.tangerine; x.fillRect(0, h * 0.24, w, h * 0.52);
    x.fillStyle = ITEM.sunflower; x.fillRect(0, h * 0.15, w, h * 0.05); x.fillRect(0, h * 0.8, w, h * 0.05);
    for (const cx of [0, w / 2, w]) text(x, 'SOUP', cx, h * 0.52, 106, ITEM.cream, { shadow: 'rgba(120,50,0,.4)', spacing: 4 });
    for (const cx of [w * 0.25, w * 0.75]) {
      x.fillStyle = ITEM.cream; x.beginPath(); x.ellipse(cx, h * 0.52, 54, 38, 0, 0, Math.PI); x.fill();
      x.fillRect(cx - 62, h * 0.49, 124, 9);
      x.strokeStyle = ITEM.cream; x.lineWidth = 8; x.lineCap = 'round';
      for (const dx of [-22, 8, 36]) { x.beginPath(); x.moveTo(cx + dx - 6, h * 0.44); x.bezierCurveTo(cx + dx + 10, h * 0.4, cx + dx - 16, h * 0.34, cx + dx, h * 0.29); x.stroke(); }
    }
  });
  g.add(at(sleeve(0.418, 0.56, tex, { roughness: 0.55 }), 0, 0.47, 0));
  return g;
}

function bubbleWrap() {
  const g = new THREE.Group();
  const bendY = x => 0.17 * x * x;
  const surf = (x, z) => 0.03 + bendY(x) + 0.012 * Math.sin(z * 5);
  const sheet = glassMesh(softBox(1.56, 0.045, 1.14, 0.02, 30, 2, 8, v => { v.y += bendY(v.x) + 0.012 * Math.sin(v.z * 5); }).translate(0, 0.03, 0), '#cfdfe4', { opacity: 0.46, inner: false });
  g.add(sheet);
  // heat-sealed edge
  const edgeMat = M.std('#ffffff', { roughness: 0.2, transparent: true, opacity: 0.8 });
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const x = -0.77 + i * 0.077; pts.push(new THREE.Vector3(x, surf(x, s * 0.56) + 0.022, s * 0.56)); }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.012, 6), edgeMat, false));
    g.add(at(mesh(rbox(0.024, 0.03, 1.12, 0.012), edgeMat, false), s * 0.768, surf(s * 0.768, 0) + 0.012, 0));
  }
  // staggered rows of domes, the thing that makes it read as bubble wrap
  const spots = [];
  for (let j = 0; j < 5; j++) {
    const n = j % 2 ? 5 : 6;
    for (let i = 0; i < n; i++) spots.push([-0.625 + i * 0.25 + (j % 2 ? 0.125 : 0), -0.43 + j * 0.215]);
  }
  const bubble = new THREE.SphereGeometry(0.112, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  colorize(bubble, v => new THREE.Color('#ffffff').lerp(new THREE.Color('#93b3bd'), 1 - smooth(v.y, 0.0, 0.085)));
  const skin = glassMesh(bubble, '#ffffff', { opacity: 0.55, edge: 0.96, inner: false }).children[0].material;
  skin.vertexColors = true;
  const inst = new THREE.InstancedMesh(bubble, skin, spots.length);
  const rim = new THREE.InstancedMesh(flatRing(0.112, 0.008, 24), M.std('#8eaab3', { roughness: 0.2, transparent: true, opacity: 0.75 }), spots.length);
  const glint = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), spots.length);
  const o = new THREE.Object3D();
  spots.forEach(([x, z], n) => {
    o.position.set(x, surf(x, z) + 0.024, z); o.rotation.set(0, 0, Math.atan(0.34 * x)); o.scale.set(1, 0.74, 1); o.updateMatrix();
    inst.setMatrixAt(n, o.matrix); rim.setMatrixAt(n, o.matrix);
    o.position.x -= 0.038; o.position.y += 0.07; o.position.z += 0.025; o.scale.set(1.4, 0.45, 0.9); o.updateMatrix();
    glint.setMatrixAt(n, o.matrix);
  });
  inst.renderOrder = 5; rim.renderOrder = 4;
  g.add(rim, inst, glint);
  g.rotation.y = 0.12;
  const wrap = new THREE.Group(); wrap.add(g); return wrap;
}

function appleCore() {
  const g = new THREE.Group();
  const prof = [
    [0, 0.07], [0.1, 0.02], [0.24, 0.0], [0.37, 0.05], [0.44, 0.14], [0.455, 0.215],
    [0.452, 0.221], [0.34, 0.245], [0.235, 0.31], [0.175, 0.42], [0.162, 0.52], [0.185, 0.63], [0.25, 0.72], [0.37, 0.775], [0.465, 0.8],
    [0.468, 0.806], [0.47, 0.87], [0.42, 0.95], [0.31, 1.0], [0.18, 1.0], [0.07, 0.955], [0, 0.935]
  ];
  const geo = lathe(prof, 56);
  const info = [];
  deform(geo, (v, i) => {
    const row = i % prof.length, th = Math.atan2(v.x, v.z);
    const flesh = row >= 6 && row <= 14;
    info.push(flesh ? 1 : 0);
    if (flesh) {
      const bite = 1 + 0.1 * Math.sin(th * 7 + v.y * 9) + 0.07 * Math.sin(th * 13 - v.y * 23);
      v.x *= bite; v.z *= bite;
    } else {
      const lobe = 1 + 0.035 * Math.cos(th * 5);
      v.x *= lobe; v.z *= lobe;
    }
    if (row === 5 || row === 6) v.y += 0.028 * Math.sin(th * 9) + 0.016 * Math.sin(th * 17 + 1);
    if (row === 14 || row === 15) v.y += 0.028 * Math.sin(th * 8 + 2) + 0.016 * Math.sin(th * 19);
  });
  smoothNormals(geo);
  colorize(geo, (v, i) => {
    if (info[i]) { const brown = Math.max(0, Math.sin(v.y * 31 + v.x * 17) * Math.sin(v.z * 23 + 2)); return new THREE.Color('#f6e7b4').lerp(new THREE.Color('#d9ab62'), brown * 0.7 + smooth(Math.abs(v.y - 0.51), 0.2, 0.3) * 0.25); }
    return new THREE.Color('#97152c').lerp(new THREE.Color('#b8372a'), Math.max(0, Math.sin(Math.atan2(v.x, v.z) * 3 + v.y * 4)) * 0.55);
  });
  g.add(mesh(geo, M.phys('#ffffff', { vertexColors: true, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 })));
  const seed = M.std('#3f2412', { roughness: 0.45 });
  for (const [a, y] of [[0.15, 0.56], [0.55, 0.45], [-0.35, 0.47], [Math.PI + 0.1, 0.54], [Math.PI - 0.4, 0.46]]) {
    const s = mesh(new THREE.SphereGeometry(0.043, 12, 8), seed); s.scale.set(0.8, 1.45, 0.6);
    s.position.set(Math.sin(a) * 0.185, y, Math.cos(a) * 0.185); s.rotation.set(0, a, 0.35); g.add(s);
  }
  const wood = M.std('#6b4a22', { roughness: 0.8 });
  const stem = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.93, 0), new THREE.Vector3(0.015, 1.07, 0), new THREE.Vector3(0.09, 1.2, 0)]), 12, 0.026, 8), wood);
  g.add(stem);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(at(mesh(new THREE.SphereGeometry(0.028, 8, 6), wood), Math.sin(a) * 0.045, 0.045, Math.cos(a) * 0.045)); }
  return g;
}

function phone() {
  const g = new THREE.Group();
  const shell = M.phys(ITEM.charcoal, { roughness: 0.32, metalness: 0.35, clearcoat: 0.6 });
  g.add(at(mesh(softBox(0.66, 0.11, 1.26, 0.05, 20, 4, 36, v => {
    // round the four corners of the outline
    const cx = 0.33 - 0.12, cz = 0.63 - 0.12;
    const dx = Math.abs(v.x) - cx, dz = Math.abs(v.z) - cz;
    if (dx > 0 && dz > 0) { const l = Math.hypot(dx, dz), m = Math.max(dx, dz); const k = m / l; v.x = Math.sign(v.x) * (cx + dx * k); v.z = Math.sign(v.z) * (cz + dz * k); }
  }), shell), 0, 0.085, 0));
  const tex = labelTexture('lab-phone', 320, 640, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, w * 0.5, h); gr.addColorStop(0, ITEM.sunflower); gr.addColorStop(1, ITEM.lilac);
    roundRect(x, 0, 0, w, h, 44); x.fillStyle = gr; x.fill();
    x.fillStyle = ITEM.charcoal; roundRect(x, w / 2 - 46, 14, 92, 24, 12); x.fill();
    text(x, '9:41', w / 2, 118, 78, ITEM.cream, { shadow: 'rgba(43,47,51,.35)' });
    const cols = [ITEM.berry, ITEM.tangerine, ITEM.sunflower, ITEM.lilac, ITEM.sunflower, ITEM.berry, ITEM.lilac, ITEM.tangerine, ITEM.berry];
    cols.forEach((c, i) => {
      const ix = 38 + (i % 3) * 90, iy = 210 + Math.floor(i / 3) * 98;
      roundRect(x, ix, iy, 64, 64, 18); x.fillStyle = c; x.fill(); x.lineWidth = 5; x.strokeStyle = ITEM.cream; x.stroke();
    });
    x.fillStyle = 'rgba(255,246,229,.45)'; roundRect(x, 26, h - 118, w - 52, 78, 28); x.fill();
    [ITEM.tangerine, ITEM.berry, ITEM.lilac].forEach((c, i) => { roundRect(x, 50 + i * 84, h - 106, 54, 54, 16); x.fillStyle = c; x.fill(); });
    // cracked glass
    x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineCap = 'round';
    const line = (pts, lw) => { x.lineWidth = lw; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
    line([[318, 150], [262, 196], [248, 252], [196, 288], [176, 370]], 3.5);
    line([[262, 196], [200, 180], [150, 142]], 2); line([[248, 252], [292, 310], [286, 378]], 2);
    line([[196, 288], [128, 296]], 1.6); line([[262, 196], [292, 118]], 1.6); line([[318, 150], [240, 142]], 1.4);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.59, 1.18).rotateX(-Math.PI / 2),
    M.phys('#ffffff', { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.28, transparent: true, roughness: 0.12, clearcoat: 1, envMapIntensity: 0.5 }));
  screen.position.y = 0.143; g.add(screen);
  // back: a camera bump with two lenses
  g.add(at(mesh(rbox(0.26, 0.035, 0.26, 0.016), shell), -0.14, 0.025, -0.4));
  for (const z of [-0.455, -0.345]) g.add(at(mesh(cyl(0.047, 0.047, 0.016, 20), M.metal('#aab2ba')), -0.14, 0.006, z));
  g.add(at(mesh(rbox(0.026, 0.05, 0.2, 0.012), M.metal('#aab2ba')), 0.335, 0.085, -0.22));
  g.rotation.y = 0.3;
  const wrap = new THREE.Group(); wrap.add(g); return wrap;
}

function cerealBox() {
  const g = new THREE.Group();
  const front = labelTexture('lab-cereal', 512, 728, (x, w, h) => {
    x.fillStyle = ITEM.sunflower; x.fillRect(0, 0, w, h);
    x.fillStyle = ITEM.lilac; x.beginPath(); x.moveTo(0, h * 0.8); x.lineTo(w, h * 0.72); x.lineTo(w, h * 0.8); x.lineTo(0, h * 0.88); x.fill();
    x.fillStyle = ITEM.cream; roundRect(x, 46, 78, w - 92, 248, 54); x.fill();
    text(x, 'OAT', w / 2, 150, 148, ITEM.berry, { maxW: 380, spacing: 4 });
    text(x, 'RINGS', w / 2, 266, 118, ITEM.charcoal, { maxW: 380, spacing: 2 });
    const ring = (cx, cy, r, tilt) => {
      x.save(); x.translate(cx, cy); x.rotate(tilt); x.scale(1, 0.66);
      x.lineWidth = r * 0.62; x.strokeStyle = '#a9763f'; x.beginPath(); x.arc(0, 4, r, 0, 7); x.stroke();
      x.strokeStyle = ITEM.kraft; x.beginPath(); x.arc(0, -3, r, 0, 7); x.stroke();
      x.lineWidth = r * 0.16; x.strokeStyle = '#e2bd84'; x.beginPath(); x.arc(0, -7, r, 3.4, 5.4); x.stroke();
      x.restore();
    };
    const r = rng(5);
    for (let i = 0; i < 20; i++) ring(135 + r() * 245, 456 + r() * 58 - Math.max(0, 70 - Math.abs(i % 7 - 3) * 24) * 0.5, 25, (r() - 0.5) * 1.2);
    x.fillStyle = ITEM.cream; x.beginPath(); x.ellipse(w / 2, 505, 182, 148, 0, 0, Math.PI); x.fill();
    x.fillStyle = ITEM.berry; roundRect(x, w / 2 - 190, 494, 380, 26, 13); x.fill();
    x.fillStyle = '#f2e4ca'; x.beginPath(); x.ellipse(w / 2, 590, 108, 36, 0, 0, Math.PI); x.fill();
    ring(92, 392, 22, -0.5); ring(430, 372, 18, 0.7); ring(72, 668, 20, 0.4); ring(452, 650, 24, -0.8);
  });
  const side = labelTexture('lab-cereal-side', 192, 728, (x, w, h) => {
    x.fillStyle = ITEM.sunflower; x.fillRect(0, 0, w, h);
    x.fillStyle = ITEM.lilac; x.fillRect(0, h * 0.77, w, h * 0.07);
    x.fillStyle = ITEM.cream; roundRect(x, 34, 110, w - 68, 360, 30); x.fill();
    x.save(); x.translate(w / 2, 290); x.rotate(-Math.PI / 2); text(x, 'OAT RINGS', 0, 0, 78, ITEM.berry, { maxW: 320 }); x.restore();
  });
  const fm = M.std('#ffffff', { map: front, roughness: 0.55 }), sm = M.std('#ffffff', { map: side, roughness: 0.6 }), top = M.paper(ITEM.sunflower, { bumpScale: 0.5 });
  const geo = softBox(0.95, 1.35, 0.38, 0.035, 20, 28, 8, v => {
    v.z += Math.sign(v.z) * 0.035 * Math.max(0, 1 - Math.pow(v.x / 0.475, 2)) * Math.max(0, 1 - Math.pow(v.y / 0.675, 2));
  });
  const body = new THREE.Mesh(geo, [sm, sm, top, top, fm, fm]); body.castShadow = body.receiveShadow = true;
  g.add(at(body, 0, 0.675, 0));
  const berry = M.paper(ITEM.berry, { bumpScale: 0.5 });
  const flap = mesh(rbox(0.96, 0.11, 0.385, 0.03), berry); flap.position.y = 1.335; g.add(flap);
  g.add(at(mesh(rbox(0.32, 0.045, 0.12, 0.018), berry), 0, 1.4, 0.05));
  return g;
}

function chipBag() {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry(0.94, 1.22, 0.13, 20, 28, 3);
  deform(geo, v => {
    const ty = Math.min(1, Math.abs(v.y) / 0.61), tx = Math.min(1, Math.abs(v.x) / 0.47);
    const puff = 0.1 + 2.9 * Math.pow(Math.max(0, 1 - ty * ty * ty), 0.8) * (1 - 0.72 * Math.pow(tx, 3));
    const wr = 0.012 * Math.sin(v.x * 31 + v.y * 9) * smooth(ty, 0.55, 0.95);
    v.z = v.z * puff + wr;
    v.x *= 1 - 0.09 * (1 - ty) * tx + 0.02 * Math.sin(v.y * 14) * tx;
  });
  smoothNormals(geo);
  const tex = labelTexture('lab-chips', 512, 664, (x, w, h) => {
    x.fillStyle = ITEM.tangerine; x.fillRect(0, 0, w, h);
    x.save(); x.translate(w / 2, h * 0.36);
    x.fillStyle = ITEM.sunflower; x.beginPath();
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, rr = i % 2 ? 168 : 258; x.lineTo(Math.cos(a) * rr * 0.95, Math.sin(a) * rr * 0.72); }
    x.closePath(); x.fill(); x.restore();
    x.save(); x.translate(w / 2, h * 0.37); x.rotate(-0.07);
    x.fillStyle = ITEM.berry; roundRect(x, -218, -70, 436, 140, 36); x.fill();
    text(x, 'CRUNCH', 0, 4, 116, ITEM.cream, { shadow: 'rgba(60,10,40,.5)', maxW: 394, spacing: 3 });
    x.restore();
    const chip = (cx, cy, s, a) => {
      x.save(); x.translate(cx, cy); x.rotate(a); x.scale(s, s);
      x.fillStyle = '#d99a3c'; x.beginPath(); x.moveTo(-66, 4); x.bezierCurveTo(-50, -52, 48, -60, 68, -8); x.bezierCurveTo(54, 50, -40, 58, -66, 4); x.fill();
      x.fillStyle = '#ffd873'; x.beginPath(); x.moveTo(-56, 0); x.bezierCurveTo(-40, -44, 40, -50, 58, -10); x.bezierCurveTo(44, 36, -34, 44, -56, 0); x.fill();
      x.fillStyle = '#c4842c'; for (const [dx, dy] of [[-18, -12], [14, 6], [28, -20], [-6, 18]]) { x.beginPath(); x.arc(dx, dy, 4.5, 0, 7); x.fill(); }
      x.restore();
    };
    chip(170, h * 0.7, 1.15, -0.35); chip(322, h * 0.74, 1.3, 0.3); chip(250, h * 0.63, 0.9, 0.12);
  });
  const foil = M.std(ITEM.tangerine, { roughness: 0.3, metalness: 0.6 });
  const print = M.std('#ffffff', { map: tex, roughness: 0.3, metalness: 0.28 });
  const bag = new THREE.Mesh(geo, [foil, foil, foil, foil, print, print]); bag.castShadow = bag.receiveShadow = true;
  g.add(at(bag, 0, 0.7, 0));
  const crimp = M.std('#ffb066', { roughness: 0.28, metalness: 0.72 });
  for (const y of [0.04, 1.36]) {
    g.add(at(mesh(rbox(0.95, 0.1, 0.03, 0.012), crimp), 0, y, 0));
    for (let i = 0; i < 22; i++) {
      const t = mesh(rbox(0.018, 0.108, 0.046, 0.008, 1), foil);
      t.position.set(-0.45 + i * 0.043, y, 0); g.add(t);
    }
  }
  return g;
}

function waterBottle() {
  const g = new THREE.Group();
  const prof = [[0, 0.07], [0.12, 0.04], [0.24, 0.0], [0.31, 0.03], [0.34, 0.1]];
  for (const y of [0.15, 0.22, 0.29]) prof.push([0.34, y - 0.028], [0.306, y], [0.34, y + 0.028]);
  prof.push([0.34, 0.4], [0.34, 0.76], [0.31, 0.82], [0.335, 0.9], [0.31, 0.99], [0.23, 1.1], [0.15, 1.19], [0.14, 1.27], [0.15, 1.32]);
  g.add(glassMesh(lathe(prof, 48), '#eef7fa', { opacity: 0.2, edge: 0.92 }));
  for (const [r, y] of [[0.34, 0.1], [0.34, 0.345], [0.335, 0.77], [0.335, 0.9], [0.15, 1.2]]) g.add(glassMesh(flatRing(r, 0.009).translate(0, y, 0), '#ffffff', { opacity: 0.5, inner: false }));
  const tex = labelTexture('lab-water', 1024, 192, (x, w, h) => {
    x.fillStyle = ITEM.cream; x.fillRect(0, 0, w, h);
    x.fillStyle = ITEM.lilac; x.fillRect(0, h * 0.1, w, h * 0.07); x.fillRect(0, h * 0.82, w, h * 0.07);
    for (const cx of [0, w / 2, w]) text(x, 'SPRING', cx, h * 0.52, 90, ITEM.charcoal, { spacing: 5, maxW: 380 });
    for (const cx of [w * 0.25, w * 0.75]) { x.fillStyle = ITEM.lilac; for (const dx of [-34, 0, 34]) { x.beginPath(); x.arc(cx + dx, h * 0.5, dx ? 9 : 15, 0, 7); x.fill(); } }
  });
  g.add(at(sleeve(0.345, 0.34, tex, { roughness: 0.45 }), 0, 0.555, 0));
  g.add(at(mesh(flatRing(0.162, 0.02), M.std(ITEM.lilac, { roughness: 0.4 })), 0, 1.31, 0));
  const cap = M.std(ITEM.lilac, { roughness: 0.38 });
  g.add(mesh(lathe([[0, 1.33], [0.17, 1.33], [0.178, 1.345], [0.178, 1.47], [0.16, 1.49], [0, 1.492]], 40), cap));
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2;
    const r = mesh(rbox(0.017, 0.11, 0.018, 0.007, 1), cap, false);
    r.position.set(Math.sin(a) * 0.181, 1.405, Math.cos(a) * 0.181); r.rotation.y = a; g.add(r);
  }
  return g;
}

function coffeeGrounds() {
  const g = new THREE.Group();
  const prof = [[0, 0.025], [0.1, 0.012], [0.2, 0.0], [0.25, 0.04], [0.31, 0.14], [0.39, 0.3], [0.46, 0.45], [0.53, 0.6], [0.6, 0.75]];
  const geo = lathe(prof, 192);
  deform(geo, v => {
    const th = Math.atan2(v.x, v.z), amp = 0.058 * smooth(v.y, 0.0, 0.2);
    const k = 1 + amp * Math.sin(24 * th);
    v.x *= k; v.z *= k;
    if (v.y > 0.7) v.y += 0.022 * Math.sin(24 * th + 1.57) + 0.012 * Math.sin(5 * th);
  });
  smoothNormals(geo);
  colorize(geo, v => {
    const th = Math.atan2(v.x, v.z);
    const line = 0.43 + 0.06 * Math.sin(th * 5) + 0.035 * Math.sin(th * 11 + 2);
    const base = new THREE.Color('#f1e6d1');
    base.lerp(new THREE.Color('#b98a5c'), (1 - smooth(v.y, line - 0.03, line + 0.04)) * 0.85);
    base.lerp(new THREE.Color('#8a5a34'), (1 - smooth(v.y, 0.04, 0.3)) * 0.7);
    base.multiplyScalar(0.93 + 0.07 * (0.5 + 0.5 * Math.sin(24 * th)));
    return base;
  });
  g.add(mesh(geo, M.paper('#ffffff', { vertexColors: true, side: THREE.DoubleSide, bumpScale: 0.4 })));
  const dome = new THREE.SphereGeometry(0.505, 56, 28, 0, Math.PI * 2, 0, Math.PI / 2);
  deform(dome, v => {
    const k = 1 + 0.05 * Math.sin(v.x * 17 + v.z * 11) * Math.sin(v.z * 19 - v.x * 7) + 0.035 * Math.sin(v.x * 37) * Math.sin(v.z * 41);
    const lift = v.y > 0.03 ? k : 1;
    v.y *= 0.44 * lift; v.y += v.y > 0.02 ? 0.03 * Math.sin(v.x * 29 + 1) * Math.sin(v.z * 31) : 0;
  });
  smoothNormals(dome);
  g.add(at(mesh(dome, M.std('#4a2d1c', { roughness: 0.92, bumpMap: M.paper('#fff').bumpMap, bumpScale: 3 })), 0, 0.6, 0));
  const dark = M.std('#33200f', { roughness: 0.85 }), mid = M.std('#5d3a22', { roughness: 0.9 });
  for (let i = 0; i < 46; i++) {
    const a = hash(i * 3.1) * Math.PI * 2, r = Math.sqrt(hash(i * 1.7)) * 0.46;
    const s = mesh(new THREE.IcosahedronGeometry(0.022 + hash(i * 7) * 0.02, 1), i % 2 ? dark : mid);
    s.position.set(Math.cos(a) * r, 0.6 + 0.222 * Math.sqrt(Math.max(0, 1 - (r / 0.505) ** 2)), Math.sin(a) * r); g.add(s);
  }
  for (let i = 0; i < 12; i++) {
    const a = hash(i * 5.3) * Math.PI * 2, r = 0.38 + hash(i * 2.9) * 0.26;
    const s = mesh(new THREE.IcosahedronGeometry(0.02 + hash(i) * 0.018, 1), dark);
    s.scale.y = 0.7; s.position.set(Math.cos(a) * r, 0.018, Math.abs(Math.sin(a)) * r); g.add(s);
  }
  return g;
}

function paperCup() {
  const g = new THREE.Group();
  const white = M.paper('#f8f6ef', { side: THREE.DoubleSide, bumpScale: 0.35 });
  g.add(at(mesh(cyl(0.4, 0.29, 0.98, 48, true), white), 0, 0.49, 0));
  g.add(at(mesh(cyl(0.29, 0.29, 0.03, 36), white), 0, 0.02, 0));
  g.add(at(mesh(flatRing(0.292, 0.016), white), 0, 0.02, 0));
  const tex = labelTexture('lab-sleeve', 512, 160, (x, w, h) => {
    x.fillStyle = ITEM.kraft; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(110,70,30,.2)'; for (let i = 0; i < w; i += 14) x.fillRect(i, 0, 5, h);
    x.fillStyle = '#a9763f'; x.fillRect(0, 12, w, 8); x.fillRect(0, h - 20, w, 8);
  });
  g.add(at(mesh(cyl(0.384, 0.332, 0.42, 48, true), M.paper('#ffffff', { map: tex, side: THREE.DoubleSide })), 0, 0.46, 0));
  const plastic = M.std('#f4f3ee', { roughness: 0.34 });
  g.add(mesh(lathe([[0.4, 0.965], [0.445, 0.975], [0.45, 1.005], [0.425, 1.02], [0.415, 1.05], [0.37, 1.062], [0.345, 1.1], [0.325, 1.11], [0.29, 1.092], [0, 1.092]], 48), plastic));
  g.add(at(mesh(rbox(0.16, 0.022, 0.065, 0.03), M.std(ITEM.charcoal, { roughness: 0.6 }), false), 0.0, 1.097, 0.21));
  g.add(at(mesh(flatRing(0.405, 0.016), plastic), 0, 0.98, 0));
  return g;
}

function cflBulb() {
  const g = new THREE.Group();
  const metal = M.metal('#d3d9de', { roughness: 0.3 });
  const prof = [[0, 0], [0.07, 0.002], [0.09, 0.05], [0.13, 0.06]];
  for (let i = 0; i < 5; i++) { const y = 0.09 + i * 0.055; prof.push([0.165, y], [0.14, y + 0.028]); }
  prof.push([0.17, 0.37], [0, 0.37]);
  g.add(mesh(lathe(prof, 36), metal));
  g.add(mesh(lathe([[0, 0.0], [0.065, 0.0], [0.075, 0.035], [0, 0.036]], 20), M.std(ITEM.charcoal, { metalness: 0.4, roughness: 0.5 })));
  g.add(mesh(lathe([[0.17, 0.36], [0.21, 0.4], [0.27, 0.54], [0.272, 0.6], [0.24, 0.625], [0, 0.625]], 40), M.phys('#f4f1e8', { roughness: 0.4, clearcoat: 0.4 })));
  const pts = [];
  for (let i = 0; i <= 140; i++) {
    const t = i / 140, a = t * Math.PI * 2 * 3.15;
    const r = 0.19 * (1 - 0.25 * smooth(t, 0.86, 1));
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0.62 + t * 0.96, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const glassWhite = M.phys('#fdfaf0', { roughness: 0.18, clearcoat: 1, emissive: 0xfff3c4, emissiveIntensity: 0.1 });
  g.add(mesh(new THREE.TubeGeometry(curve, 260, 0.073, 14), glassWhite));
  for (const p of [pts[0], pts[pts.length - 1]]) g.add(at(mesh(new THREE.SphereGeometry(0.073, 14, 10), glassWhite), p.x, p.y, p.z));
  return g;
}

const BUILDERS = {
  sodaCan, plasticBag, bananaPeel, batteryAA, cardboardBox, foamBox, glassJar, napkin,
  steelCan, bubbleWrap, appleCore, phone, cerealBox, chipBag, waterBottle, coffeeGrounds, paperCup, cflBulb
};
export const MODELS = Object.fromEntries(Object.entries(BUILDERS).map(([k, fn]) => [k, () => mergeStatic(fn())]));
// the kit models: one recipe each, plus how to present it ({ tilt, size, stand })
export const MODEL_POSE = {};
for (const [id, [kind, options, pose]] of Object.entries(RECIPES)) {
  MODELS[id] = () => mergeStatic(KIT[kind](options));
  if (pose) MODEL_POSE[id] = pose;
}

// ---------------------------------------------------------------- bins: hinged lids that gulp

export const BIN = { w: 1.9, d: 1.6, h: 1.75, taper: 0.88 };
const BIN_LABEL = { recycle: 'RECYCLE', compost: 'COMPOST', trash: 'TRASH', dropoff: 'DROP-OFF' };
// The same shapes as the SVG symbols in index.html (48 x 48 view box).
const ICON_PATHS = {
  compost: ['M9 39C9 20 21 9 40 8c0 19-9 31-27 31', 'M9 39l17-17'],
  trash: ['M10 14h28', 'M19 14V8h10v6', 'M14 14l2 27h16l2-27', 'M21 22v12M27 22v12'],
  dropoff: ['M24 6v23', 'M15 20l9 9 9-9', 'M8 34v7h32v-7']
};

function binDecal(kind) {
  return labelTexture('bin-' + kind, 512, 512, (x) => {
    x.save();
    x.translate(256 - 24 * 6.5, 18); x.scale(6.5, 6.5);
    x.strokeStyle = '#ffffff'; x.lineWidth = 4.5; x.lineCap = 'round'; x.lineJoin = 'round';
    if (kind === 'recycle') {
      x.fillStyle = '#ffffff';
      for (let k = 0; k < 3; k++) {
        x.save(); x.translate(24, 24); x.rotate(k * Math.PI * 2 / 3);
        x.lineCap = 'round'; x.beginPath(); x.arc(0, 0, 15, -Math.PI / 2, -Math.PI / 2 + 1.35); x.stroke();
        const a = -Math.PI / 2 + 1.42;
        x.rotate(a); x.beginPath(); x.moveTo(9.4, -0.6); x.lineTo(20.6, -0.6); x.lineTo(15, 8.2); x.closePath();
        x.lineWidth = 1.6; x.fill(); x.stroke(); x.lineWidth = 4.5;
        x.restore();
      }
    } else ICON_PATHS[kind].forEach(d => x.stroke(new Path2D(d)));
    x.restore();
    text(x, BIN_LABEL[kind], 256, 420, 94, '#ffffff', { maxW: 490, spacing: 2 });
  });
}

function squircle(th, hw, hd, n = 5) {
  const c = Math.cos(th), s = Math.sin(th);
  const r = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n);
  return [r * c * hw, r * s * hd];
}
function squircleShape(hw, hd, n = 5, seg = 72) {
  const s = new THREE.Shape();
  for (let i = 0; i < seg; i++) { const [x, y] = squircle(i / seg * Math.PI * 2, hw, hd, n); i ? s.lineTo(x, y) : s.moveTo(x, y); }
  s.closePath();
  return s;
}
function squircleTube(hw, hd, y, r, n = 5) {
  const pts = [];
  for (let i = 0; i < 48; i++) { const [x, z] = squircle(i / 48 * Math.PI * 2, hw, hd, n); pts.push(new THREE.Vector3(x, y, z)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, r, 10, true);
}
function tub(scale) {
  const { w, d, h, taper } = BIN;
  const geo = new THREE.CylinderGeometry(1, 1, h, 72, 16, true, Math.PI);
  deform(geo, v => {
    const th = Math.atan2(v.z, v.x), y = v.y + h / 2;
    let k = lerp(taper, 1, y / h) * scale;
    if (y < 0.16) k *= 1 - 0.07 * Math.pow((0.16 - y) / 0.16, 2);
    const [x, z] = squircle(th, w / 2 * k, d / 2 * k);
    v.set(x, y, z);
  });
  return smoothNormals(geo);
}

export function makeBin(kind) {
  const { w, d, h, taper } = BIN;
  const hw = w / 2, hd = d / 2;
  const color = new THREE.Color(COLORS[kind]);
  const paint = M.toy(color);
  const lidPaint = M.toy(color.clone().multiplyScalar(0.76), { roughness: 0.55, clearcoat: 0.22, envMapIntensity: 0.7 });
  const dark = M.std(COLORS.charcoal, { roughness: 0.6 });

  const group = new THREE.Group();
  const body = new THREE.Group(); group.add(body);
  const shell = new THREE.Group(); body.add(shell);
  shell.add(mesh(tub(1), paint));
  const inside = mesh(tub(0.94), M.toyInside(color), false); inside.userData.keep = true; shell.add(inside);
  const floor = mesh(new THREE.ShapeGeometry(squircleShape(hw * taper * 0.94, hd * taper * 0.94)).rotateX(-Math.PI / 2), M.std(color.clone().multiplyScalar(0.35), { roughness: 0.85 }), false);
  floor.position.y = 0.14; shell.add(floor);
  const base = mesh(new THREE.ShapeGeometry(squircleShape(hw * taper * 0.94, hd * taper * 0.94)).rotateX(Math.PI / 2), paint, false);
  base.position.y = 0.012; shell.add(base);
  shell.add(mesh(squircleTube(hw - 0.012, hd - 0.012, h, 0.075), paint));
  shell.add(mesh(squircleTube(hw * 0.985, hd * 0.985, h - 0.19, 0.036), paint));
  // wheels at the back
  const hub = M.std('#c9d0d6', { metalness: 0.7, roughness: 0.35 });
  for (const s of [-1, 1]) {
    const x = s * (hw * taper - 0.01), z = -hd * taper + 0.12;
    const tyre = mesh(new THREE.TorusGeometry(0.155, 0.075, 14, 32).rotateY(Math.PI / 2), dark);
    shell.add(at(tyre, x, 0.23, z));
    shell.add(at(mesh(cyl(0.11, 0.11, 0.1, 24).rotateZ(Math.PI / 2), dark), x, 0.23, z));
    shell.add(at(mesh(cyl(0.05, 0.05, 0.19, 20).rotateZ(Math.PI / 2), hub), x, 0.23, z));
  }
  mergeStatic(shell);

  // front decal, tilted to match the taper
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.22), M.std('#ffffff', { map: binDecal(kind), transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const yc = 0.78;
  decal.position.set(0, yc, hd * lerp(taper, 1, yc / h) + 0.014);
  decal.rotation.x = Math.atan((1 - taper) * hd / h);
  decal.renderOrder = 2;
  body.add(decal);

  // the lid, hinged at the back top edge
  const lid = new THREE.Group();
  lid.position.set(0, h + 0.075, -hd - 0.04);
  const panel = new THREE.Group(); lid.add(panel);
  const slab = (a, b, depth, bevel, y) => {
    const g = new THREE.ExtrudeGeometry(squircleShape(a, b), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
    g.rotateX(-Math.PI / 2);
    const m = mesh(g, lidPaint); m.position.set(0, y, hd + 0.04);
    return m;
  };
  panel.add(slab(hw + 0.04, hd + 0.04, 0.07, 0.04, 0.0));
  // the underside: a darker plate, so an open lid reads as a mouth even in full sun
  const palate = mesh(new THREE.ShapeGeometry(squircleShape(hw - 0.13, hd - 0.13)).rotateX(Math.PI / 2), M.std(color.clone().multiplyScalar(0.4), { roughness: 0.85, envMapIntensity: 0.5 }), false);
  palate.position.set(0, -0.046, hd + 0.04); panel.add(palate);
  panel.add(slab(hw - 0.24, hd - 0.24, 0.04, 0.035, 0.09));
  panel.add(at(mesh(rbox(0.58, 0.075, 0.14, 0.035), lidPaint), 0, 0.03, d + 0.13));
  for (const s of [-1, 1]) panel.add(at(mesh(cyl(0.075, 0.075, 0.28, 20).rotateZ(Math.PI / 2), lidPaint), s * 0.55, 0.0, 0.01));
  const handle = new THREE.CatmullRomCurve3([[-0.6, 0.04, 0.12], [-0.52, 0.06, -0.1], [-0.36, 0.06, -0.13], [0.36, 0.06, -0.13], [0.52, 0.06, -0.1], [0.6, 0.04, 0.12]].map(p => new THREE.Vector3(...p)), false, 'centripetal');
  panel.add(mesh(new THREE.TubeGeometry(handle, 40, 0.048, 10), lidPaint));
  mergeStatic(panel);
  body.add(lid);

  return {
    kind, group, body, lid,
    angle: 0,
    setLid(a) { this.angle = a; lid.rotation.x = -a; },
    setSquash(s) { body.scale.set(1 + s / 2, 1 - s, 1 + s / 2); }
  };
}

// ---------------------------------------------------------------- conveyor

export function makeBelt({ length = 10.2, width = 1.9, legHeight = 2.3, legs = 3 } = {}) {
  const g = new THREE.Group();
  const tex = labelTexture('belt-cleats-' + length, 256, 64, (x, w, h) => {
    x.fillStyle = '#2f3437'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      x.fillStyle = '#454d54'; x.fillRect(i * 64 + 20, 0, 11, h);
      x.fillStyle = '#626c74'; x.fillRect(i * 64 + 20, 0, 3, h);
      x.fillStyle = '#23272a'; x.fillRect(i * 64 + 31, 0, 3, h);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(length / 1.2, 1);

  const frame = new THREE.Group(); g.add(frame);
  const rubber = M.std('#2f3437', { roughness: 0.85 });
  frame.add(at(mesh(rbox(length, 0.14, width - 0.25, 0.05), rubber), 0, -0.077, 0));
  const top = mesh(new THREE.PlaneGeometry(length - 0.1, width - 0.34).rotateX(-Math.PI / 2), M.rubber({ map: tex }), false);
  top.position.y = 0.002; g.add(top);
  const yellow = M.toy(COLORS.machine, { clearcoat: 0.4 });
  for (const s of [-1, 1]) frame.add(at(mesh(rbox(length + 0.5, 0.36, 0.2, 0.08), yellow), 0, -0.11, s * (width / 2 - 0.07)));
  const charcoal = M.std('#3a4146', { roughness: 0.55, metalness: 0.3 });
  for (const s of [-1, 1]) {
    frame.add(at(mesh(cyl(0.26, 0.26, width - 0.28, 28).rotateX(Math.PI / 2), charcoal), s * (length / 2 + 0.06), -0.2, 0));
    for (const z of [-1, 1]) {
      frame.add(at(mesh(cyl(0.2, 0.2, 0.12, 28).rotateX(Math.PI / 2), yellow), s * (length / 2 + 0.06), -0.2, z * (width / 2 + 0.02)));
      frame.add(at(mesh(cyl(0.065, 0.065, 0.14, 16).rotateX(Math.PI / 2), charcoal), s * (length / 2 + 0.06), -0.2, z * (width / 2 + 0.03)));
    }
  }
  const warm = M.toy(COLORS.legs, { roughness: 0.55 });
  for (let i = 0; i < legs; i++) {
    const lx = -length / 2 + 0.75 + i * (length - 1.5) / (legs - 1);
    const hh = legHeight - 0.24;
    for (const s of [-1, 1]) {
      const z = s * (width / 2 - 0.18);
      frame.add(at(mesh(rbox(0.26, hh, 0.26, 0.08), warm), lx, -0.24 - hh / 2, z));
      frame.add(at(mesh(cyl(0.21, 0.24, 0.1, 24), charcoal), lx, -legHeight + 0.05, z));
      const ao = aoDecal(0.45, 0.45, 0.32); ao.position.set(lx, -legHeight + 0.012, z); g.add(ao);
    }
    frame.add(at(mesh(rbox(0.13, 0.13, width - 0.4, 0.05), warm), lx, -legHeight * 0.62, 0));
  }
  mergeStatic(frame);
  // The belt flows toward -x: more distance travelled slides the pattern further left.
  g.userData.setOffset = worldUnits => { tex.offset.x = (worldUnits / 1.2) % 1; };
  return g;
}

// ---------------------------------------------------------------- the floating sorting pad

function padTexture(key, rx, rz, bays, walk) {
  return labelTexture(key, 1024, 1024, (x, w, h) => {
    const px = v => (v / (2 * rx) + 0.5) * w, pz = v => (v / (2 * rz) + 0.5) * h;
    const sx = w / (2 * rx), sz = h / (2 * rz);
    x.fillStyle = '#d5c6a6'; x.fillRect(0, 0, w, h);
    const r = rng(77);
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() > 0.5 ? 'rgba(150,132,100,.17)' : 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(r() * w, r() * h, 0.8 + r() * 2.2, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 12;
    x.beginPath(); x.ellipse(w / 2, h / 2, w / 2 - 34, h / 2 - 34, 0, 0, 7); x.stroke();
    for (const b of bays) {
      x.fillStyle = 'rgba(255,255,255,.8)';
      roundRect(x, px(b.x - b.w / 2), pz(b.z - b.d / 2), b.w * sx, b.d * sz, 30); x.fill();
      x.strokeStyle = 'rgba(140,116,78,.45)'; x.lineWidth = 6; x.stroke();
    }
    if (walk !== undefined) {
      x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 13; x.lineCap = 'round'; x.setLineDash([30, 30]);
      x.beginPath(); x.moveTo(px(-rx * 0.66), pz(walk)); x.quadraticCurveTo(px(0), pz(walk + 0.55), px(rx * 0.66), pz(walk)); x.stroke();
    }
  });
}

export function makePad(key, rx, rz, bays, walk, thickness = 0.5) {
  const g = new THREE.Group();
  const side = mesh(cyl(1, 1, thickness, 96, true), M.std('#cdbd9c', { roughness: 0.9 }), false);
  side.scale.set(rx, 1, rz); side.position.y = -thickness / 2; g.add(side);
  const uvGeo = new THREE.CircleGeometry(1, 96);
  const top = mesh(uvGeo.rotateX(-Math.PI / 2), M.std('#ffffff', { roughness: 0.92, map: padTexture(key, rx, rz, bays, walk) }), false);
  top.scale.set(rx, 1, rz); g.add(top);
  const lip = mesh(new THREE.TorusGeometry(1, 0.006, 8, 120).rotateX(Math.PI / 2), M.std('#f4efe2', { roughness: 0.8 }), false);
  lip.scale.set(rx, 9, rz); g.add(lip);
  return g;
}

const UNDER = [[9.3, -0.3], [9.0, -0.75], [8.6, -0.95], [7.2, -1.9], [6.3, -2.35], [5.2, -3.1], [3.0, -4.4], [1.2, -5.4], [0, -5.9]];

export function makeIsland({ rx = 6.4, rz = 5.9, bays = [], walk } = {}) {
  const g = new THREE.Group();
  g.add(makePad(`pad-island-${rx}-${rz}-${bays.length}`, rx, rz, bays, walk, 0.46));
  // grass rim with a rounded edge
  const grass = M.std('#82b163', { roughness: 1 });
  const gr = mesh(lathe([[0.9, -0.42], [1.0, -0.42], [1.012, -0.3], [1.014, -0.17], [1.006, -0.075], [0.988, -0.045], [0.9, -0.04]], 96), grass, false);
  gr.receiveShadow = true; gr.scale.set(rx + 0.45, 1, rz + 0.45); g.add(gr);
  const ringGeo = new THREE.RingGeometry(0.9, 0.99, 96, 1).rotateX(-Math.PI / 2);
  const ring = mesh(ringGeo, grass, false); ring.position.y = -0.04; ring.scale.set(rx + 0.45, 1, rz + 0.45); g.add(ring);
  // warm clay underside in bands
  const ug = new THREE.LatheGeometry(UNDER.slice().reverse().map(([r, y]) => new THREE.Vector2(r / 9.3, y * 0.8 - 0.1)), 72);
  deform(ug, v => {
    const th = Math.atan2(v.x, v.z), depth = smooth(-v.y, 0.5, 2.4);
    const k = 1 + depth * (0.055 * Math.sin(th * 7 + v.y * 2) + 0.035 * Math.sin(th * 13 - v.y * 3));
    v.x *= k; v.z *= k;
  });
  smoothNormals(ug);
  colorize(ug, v => {
    const th = Math.atan2(v.x, v.z), y = v.y + 0.09 * Math.sin(th * 5) + 0.05 * Math.sin(th * 11);
    return y > -0.86 ? '#ddc59d' : y > -1.72 ? '#c9a67c' : y > -2.75 ? '#b58d66' : '#a07a58';
  });
  const under = mesh(ug, M.std('#ffffff', { vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), false);
  under.scale.set(rx + 0.42, 1, rz + 0.42); g.add(under);
  // rounded rocks poking out of the underside
  const rock = new THREE.IcosahedronGeometry(1, 3);
  deform(rock, v => { v.multiplyScalar(1 + 0.16 * Math.sin(v.x * 4 + v.y * 3) * Math.sin(v.z * 5)); });
  smoothNormals(rock);
  const rocks = new THREE.InstancedMesh(rock, M.std('#bfa585', { roughness: 1 }), 11);
  const o = new THREE.Object3D();
  const spots = [[0.2, 0.84, -1.0, 0.45], [0.9, 0.7, -1.55, 0.34], [-0.55, 0.8, -1.15, 0.5], [-1.25, 0.88, -0.78, 0.3], [1.55, 0.82, -1.05, 0.4], [0.5, 0.45, -2.5, 0.42],
    [-0.2, 0.55, -2.15, 0.3], [-0.95, 0.4, -2.75, 0.36], [1.2, 0.3, -3.1, 0.28], [-1.75, 0.72, -1.4, 0.28], [0.05, 0.2, -3.55, 0.3]];
  spots.forEach(([a, f, y, s], i) => {
    o.position.set(Math.sin(a) * f * (rx + 0.35), y, Math.cos(a) * f * (rz + 0.35)); o.scale.set(s, s * 0.72, s * 0.85); o.rotation.set(i, i * 2.3, i * 0.7); o.updateMatrix(); rocks.setMatrixAt(i, o.matrix);
  });
  g.add(rocks);
  return g;
}

// Quiet props around the back of the pad: three round trees, a bench, short fence posts.
export function makeProps({ rx = 6.4, rz = 5.9, trees = [], bench } = {}) {
  const g = new THREE.Group();
  const crown = new THREE.IcosahedronGeometry(1, 4);
  deform(crown, v => { v.multiplyScalar(1 + 0.045 * Math.sin(v.x * 6) * Math.sin(v.y * 5 + 1) * Math.sin(v.z * 6 + 2)); });
  smoothNormals(crown);
  const crowns = new THREE.InstancedMesh(crown, M.std('#ffffff', { roughness: 0.95 }), trees.length * 3);
  const trunks = new THREE.InstancedMesh(cyl(0.1, 0.15, 1, 14), M.std('#b98a5c', { roughness: 0.95 }), trees.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  trees.forEach(([x, z, s], i) => {
    o.rotation.set(0, i * 1.7, 0);
    o.position.set(x, 0.5 * s, z); o.scale.set(s, s, s); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
    [[0, 1.38, 0, 0.66, '#a6d08b'], [0.36, 1.1, 0.14, 0.42, '#94c47e'], [-0.34, 1.16, 0.08, 0.4, '#b6da98']].forEach(([dx, dy, dz, r, col], k) => {
      o.position.set(x + dx * s, dy * s, z + dz * s); o.scale.setScalar(r * s); o.updateMatrix(); crowns.setMatrixAt(i * 3 + k, o.matrix); crowns.setColorAt(i * 3 + k, c.set(col));
    });
  });
  crowns.castShadow = trunks.castShadow = true;
  g.add(crowns, trunks);
  trees.forEach(([x, z, s]) => { const a = aoDecal(0.8 * s, 0.8 * s, 0.34); a.position.set(x, 0.011, z); g.add(a); });
  // fence posts along the back of the rim
  const postGeo = rbox(0.13, 0.5, 0.13, 0.055, 2);
  const angles = [];
  for (let a = 1.78; a <= 4.5; a += 0.17) angles.push(a);
  const posts = new THREE.InstancedMesh(postGeo, M.std(COLORS.legs, { roughness: 0.8 }), angles.length);
  const rails = new THREE.InstancedMesh(rbox(1, 0.07, 0.05, 0.022, 2), M.std(COLORS.legs, { roughness: 0.8 }), angles.length - 1);
  const pt = a => new THREE.Vector3(Math.sin(a) * (rx - 0.2), 0.25, Math.cos(a) * (rz - 0.2));
  angles.forEach((a, i) => {
    o.rotation.set(0, a, 0); o.position.copy(pt(a)); o.scale.set(1, 1, 1); o.updateMatrix(); posts.setMatrixAt(i, o.matrix);
    if (i) {
      const p = pt(angles[i - 1]), q = pt(a), mid = p.clone().add(q).multiplyScalar(0.5);
      o.position.set(mid.x, 0.34, mid.z); o.rotation.set(0, Math.atan2(-(q.z - p.z), q.x - p.x), 0); o.scale.set(p.distanceTo(q), 1, 1); o.updateMatrix(); rails.setMatrixAt(i - 1, o.matrix);
    }
  });
  posts.castShadow = true;
  g.add(posts, rails);
  if (bench) {
    const b = new THREE.Group();
    const wood = M.paper('#d9a66a'), leg = M.std('#5a646c', { roughness: 0.5, metalness: 0.4 });
    for (const z of [-0.13, 0.13]) b.add(at(mesh(rbox(1.5, 0.09, 0.22, 0.04), wood), 0, 0.45, z));
    for (const y of [0.72, 0.94]) b.add(at(mesh(rbox(1.5, 0.16, 0.07, 0.03), wood), 0, y, -0.27));
    for (const x of [-0.6, 0.6]) { b.add(at(mesh(rbox(0.09, 0.45, 0.4, 0.035), leg), x, 0.22, 0)); b.add(at(mesh(rbox(0.08, 0.62, 0.06, 0.025), leg), x, 0.7, -0.31)); }
    mergeStatic(b);
    b.position.set(bench[0], 0, bench[1]); b.rotation.y = bench[2] || 0; g.add(b);
    const a = aoDecal(1.6, 0.6, 0.3); a.position.set(bench[0], 0.011, bench[1]); a.rotation.z = bench[2] || 0; g.add(a);
  }
  return g;
}
