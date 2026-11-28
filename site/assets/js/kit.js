// Parametric toy models. Every builder returns a THREE.Group resting on y = 0.
// Decoration uses the item palette plus a few natural colours, all named here and kept well away from the
// four bin colours (dev/collide.html checks). Nothing on a model says where it goes: the only words are the
// made-up label words below.
import * as THREE from 'three';
import { ITEM, M, glassMesh, labelTexture, roundRect, rng, hash, clamp, lerp, smooth } from './world.js';
import { mesh, rbox, lathe, at, cyl, smoothNormals, deform, softBox, text } from './shapes.js';

const PAL = {
  ...ITEM,
  white: '#f8f6ef', ink: '#2b2f33', grey: '#c9d0d6', steel: '#d6dde3', alu: '#cdd4d9', brass: '#c9a24a',
  amber: '#8a5a2b', clear: '#e6f3f6', newsprint: '#ece6d6', paleYellow: '#e9d48a', netted: '#d9b77a',
  avoSkin: '#3d4a24', avoFlesh: '#d3d98a', frond: '#8db536', bark: '#8d6034', grounds: '#4a3324',
  pink: '#e58fb8', sauce: '#8f2a12', onion: '#c8913f', peach: '#ffd9a8', husk: '#d9bd84'
};
const col = k => PAL[k];

// ---------------------------------------------------------------- small helpers

const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };
// settles a finished model on the floor, centred
function ground(inner) {
  const wrap = group(inner);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap, true);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.x -= c.x; inner.position.z -= c.z; inner.position.y -= box.min.y;
  return wrap;
}
const matte = (k, o = {}) => M.std(col(k), { roughness: 0.75, ...o });
const gloss = (k, o = {}) => M.toy(col(k), { roughness: 0.4, ...o });
const paper = (k, o = {}) => M.paper(col(k), { bumpScale: 0.45, ...o });
const metal = (k, o = {}) => M.metal(col(k), { roughness: 0.32, ...o });
const clearFilm = (o = {}) => M.phys('#eef5fa', {
  roughness: 0.18, transparent: true, opacity: 0.5, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.12,
  envMapIntensity: 1.8, depthWrite: false, ...o
});
const box = (w, h, d, mat, x = 0, y = 0, z = 0, r = 0.02, seg = 1) => at(mesh(rbox(w, h, d, r, seg), mat), x, y, z);
const tube = (points, r, mat, segments = 24, sides = 5, closed = false) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed, 'centripetal'), segments, r, sides, closed), mat);
const ball = (r, mat, x = 0, y = 0, z = 0, w = 10, h = 7) => at(mesh(new THREE.SphereGeometry(r, w, h), mat), x, y, z);
const torus = (r, t, mat, seg = 20, sides = 5, arc = Math.PI * 2) => mesh(new THREE.TorusGeometry(r, t, sides, seg, arc), mat);

// a flat printed material from a canvas
function printed(key, w, h, draw, o = {}) {
  return M.std('#ffffff', { map: labelTexture('kit-' + key, w, h, draw), roughness: 0.55, ...o });
}
const fill = (x, k, l, t, w, h) => { x.fillStyle = col(k) || k; x.fillRect(l, t, w, h); };
const pill = (x, k, l, t, w, h, r) => { x.fillStyle = col(k) || k; roundRect(x, l, t, w, h, r); x.fill(); };
const word = (x, str, cx, cy, size, k, maxW = 460) => text(x, str, cx, cy, size, col(k), { maxW, spacing: 3 });

// a wrap-around label: the word is printed front and back
function bandLabel(key, r, h, y, { bg = 'cream', band, word: str, ink = 'cream', art } = {}) {
  const mat = printed(key, 1024, 256, (x, w, hh) => {
    fill(x, bg, 0, 0, w, hh);
    if (band) fill(x, band, 0, hh * 0.22, w, hh * 0.56);
    for (const cx of [0, w / 2, w]) {
      if (str) word(x, str, cx, hh * 0.52, 118, ink, 400);
      if (art) art(x, cx, hh);
    }
    if (art) for (const cx of [w * 0.25, w * 0.75]) art(x, cx, hh, true);
  }, { roughness: 0.45 });
  return at(mesh(cyl(r, r, h, 28, true, Math.PI), mat, false), 0, y, 0);
}

// A thin sheet bent by fn(u, v) -> [x, y, z], with u and v running 0 to 1. Printed on top.
function surface(nu, nv, fn, mat) {
  const geo = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = fn(uv.getX(i), uv.getY(i)); p.setXYZ(i, x, y, z); }
  geo.computeVertexNormals();
  return mesh(geo, mat);
}

// A ribbon that follows points, with its own width at each end and two differently coloured faces.
function ribbon(points, width, outer, inner, thickness = 0.022, segments = 22) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const face = (offset, mat) => {
    const pos = [], idx = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, c = curve.getPoint(t), tan = curve.getTangent(t);
      const side = new THREE.Vector3().crossVectors(tan, up).normalize();
      const normal = new THREE.Vector3().crossVectors(side, tan).normalize();
      const w = width * (0.25 + 0.75 * Math.pow(Math.sin(Math.PI * clamp(t * 0.94 + 0.03)), 0.55)) / 2;
      for (let j = 0; j <= 2; j++) {
        const s = j - 1;
        const q = c.clone().addScaledVector(side, s * w).addScaledVector(normal, offset + s * s * w * 0.35);
        pos.push(q.x, q.y, q.z);
      }
    }
    for (let i = 0; i < segments; i++) for (let j = 0; j < 2; j++) {
      const a = i * 3 + j, b = a + 3;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    mat.side = THREE.DoubleSide;
    return mesh(geo, mat);
  };
  return group(face(thickness / 2, outer), face(-thickness / 2, inner));
}

// a flat shape cut out and given a little thickness
function slab(outline, depth, mats, bevel = 0) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
  geo.translate(0, 0, -depth / 2);
  return mesh(geo, mats);
}

// ---------------------------------------------------------------- cans

function can({ metal: m = 'steel', r = 0.42, h = 0.9, label }) {
  const skin = metal(m);
  const g = group(mesh(lathe([[0, 0.02], [r * 0.94, 0], [r + 0.012, 0.03], [r - 0.012, 0.07], [r - 0.012, h - 0.07], [r + 0.012, h - 0.03], [r * 0.96, h], [r * 0.9, h - 0.045], [0, h - 0.045]], 24), skin));
  for (const rr of [r * 0.62, r * 0.34]) { const ring = torus(rr, 0.011, skin, 20, 4); ring.rotation.x = Math.PI / 2; ring.position.y = h - 0.04; g.add(ring); }
  g.add(bandLabel('can-' + label.word, r + 0.002, h * 0.7, h * 0.5, {
    ...label, ink: 'cream',
    art: (x, cx, hh, side) => {
      if (!side) return;
      // coffee beans
      for (const [dx, dy, a] of [[-46, -22, 0.5], [34, 6, -0.6], [-8, 40, 0.2]]) {
        x.save(); x.translate(cx + dx, hh / 2 + dy); x.rotate(a);
        x.fillStyle = col('amber'); x.beginPath(); x.ellipse(0, 0, 26, 36, 0, 0, 7); x.fill();
        x.strokeStyle = col('cream'); x.lineWidth = 6; x.beginPath(); x.moveTo(0, -28); x.quadraticCurveTo(12, 0, 0, 28); x.stroke();
        x.restore();
      }
    }
  }));
  return ground(g);
}

// ---------------------------------------------------------------- bottles and jugs

const plastic = (k, o = {}) => M.phys(col(k), { roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, ...o });
function screwCap(g, r, h, y, k, x = 0) {
  g.add(at(mesh(lathe([[0, 0], [r, 0], [r * 1.04, 0.02], [r * 1.04, h - 0.02], [r * 0.9, h], [0, h]], 18), gloss(k)), x, y, 0));
}

function bottle({ shape, tint = 'cream', cap = 'charcoal', label }) {
  const g = group();
  if (shape === 'soda') {
    const prof = [[0, 0.1], [0.16, 0.02], [0.27, 0], [0.35, 0.1], [0.37, 0.28], [0.37, 0.55], [0.33, 0.68], [0.37, 0.86], [0.37, 1.18], [0.31, 1.36], [0.19, 1.52], [0.12, 1.62], [0.12, 1.72]];
    g.add(glassMesh(lathe(prof, 20), col(tint), { opacity: 0.34, edge: 0.92, inner: false }));
    // the five feet moulded into the base
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const foot = ball(0.13, clearFilm({ opacity: 0.55 }), Math.sin(a) * 0.2, 0.09, Math.cos(a) * 0.2, 7, 5); foot.scale.set(1, 0.7, 1); g.add(foot); }
    g.add(bandLabel('soda2l', 0.376, 0.34, 1.02, { bg: 'cream', band: label.band, word: label.word }));
    const neck = torus(0.135, 0.022, gloss(cap), 16, 4); neck.rotation.x = Math.PI / 2; neck.position.y = 1.7; g.add(neck);
    screwCap(g, 0.14, 0.13, 1.72, cap);
  } else if (shape === 'wine') {
    const glass = M.phys(col(tint), { roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.9, envMapIntensity: 1.8 });
    g.add(mesh(lathe([[0, 0.12], [0.2, 0.02], [0.3, 0], [0.32, 0.05], [0.32, 1.0], [0.29, 1.14], [0.16, 1.3], [0.115, 1.42], [0.11, 1.8], [0.13, 1.82], [0.13, 1.86], [0, 1.86]], 22), glass));
    g.add(at(mesh(cyl(0.122, 0.122, 0.26, 18), metal('brass')), 0, 1.76, 0));
    const mat = printed('wine', 512, 384, (x, w, h) => {
      fill(x, label.bg, 0, 0, w, h);
      x.strokeStyle = col('berry'); x.lineWidth = 8; x.strokeRect(150, 30, 212, h - 60);
      word(x, label.word, w / 2, h * 0.42, 66, 'charcoal', 190);
      for (let i = 0; i < 6; i++) { x.fillStyle = col('berry'); x.beginPath(); x.arc(232 + (i % 3) * 24 + (i > 2 ? 12 : 0), 262 + (i > 2 ? 22 : 0), 13, 0, 7); x.fill(); }
    });
    g.add(at(mesh(cyl(0.323, 0.323, 0.6, 28, true, Math.PI), mat, false), 0, 0.55, 0));
  } else if (shape === 'squeeze') {
    const body = mesh(lathe([[0, 0], [0.38, 0], [0.43, 0.06], [0.45, 0.3], [0.41, 0.72], [0.44, 1.05], [0.38, 1.25], [0.2, 1.34], [0, 1.34]], 22), plastic(tint));
    body.scale.z = 0.52; g.add(body);
    const mat = printed('shampoo', 384, 384, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      pill(x, 'cream', 40, 40, w - 80, h - 80, 110);
      word(x, label.word, w / 2, h * 0.45, 108, 'charcoal', 250);
      x.strokeStyle = col('berry'); x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.moveTo(100, 262); x.bezierCurveTo(150, 222, 210, 302, 284, 250); x.stroke();
    }, { transparent: true, roughness: 0.5 });
    g.add(surface(10, 8, (u, v) => { const x = (u - 0.5) * 0.62; return [x, 0.3 + v * 0.68, 0.238 * Math.sqrt(Math.max(0, 1 - (x / 0.47) ** 2)) + 0.006]; }, mat));
    const flip = mesh(lathe([[0, 1.33], [0.22, 1.33], [0.23, 1.36], [0.2, 1.52], [0.16, 1.55], [0, 1.55]], 18), gloss(cap)); flip.scale.z = 0.72; g.add(flip);
    g.add(box(0.2, 0.03, 0.06, gloss(cap), 0, 1.54, 0.13, 0.012));
  } else {
    // jugs: a squared body, sloping shoulders, an off-centre neck and a loop handle
    const oil = shape === 'oil', milk = shape === 'milk';
    const w = oil ? 0.78 : milk ? 0.86 : 0.96, h = oil ? 1.18 : milk ? 1.05 : 0.98, d = oil ? 0.4 : milk ? 0.74 : 0.46;
    const skin = milk ? plastic(tint, { transparent: true, opacity: 0.86, roughness: 0.45 }) : plastic(tint);
    g.add(at(mesh(softBox(w, h, d, milk ? 0.16 : 0.13, 8, 6, 4, v => {
      const t = smooth(v.y, h * 0.14, h * 0.5);
      if (oil) { if (v.x > 0) v.y -= smooth(v.x, 0, w / 2) * t * 0.24; }
      else { v.x *= 1 - t * (milk ? 0.2 : 0.06); v.z *= 1 - t * (milk ? 0.24 : 0.1); if (!milk && v.x > 0) v.y += t * 0.06 * (v.x / (w / 2)); }
    }), skin), 0, h / 2, 0));
    const nx = oil ? -w * 0.26 : milk ? -w * 0.14 : -w * 0.24;
    const neckH = oil ? 0.3 : 0.14;
    g.add(at(mesh(cyl(0.12, oil ? 0.15 : 0.17, neckH, 14), skin), nx, h + neckH / 2 - 0.04, 0));
    screwCap(g, oil ? 0.14 : milk ? 0.145 : 0.19, oil ? 0.13 : milk ? 0.11 : 0.22, h + neckH - 0.05, cap, nx);
    const top = oil ? h - 0.12 : h;
    g.add(tube([[w * 0.04, top - 0.06, 0], [w * 0.16, top + 0.2, 0], [w * 0.38, top + 0.2, 0], [w * 0.48, top - 0.04, 0], [w * 0.47, top - 0.34, 0]], oil ? 0.055 : 0.07, skin, 16, 6));
    if (!milk) {
      const mat = printed('jug-' + shape, 512, 384, (x, tw, th) => {
        x.clearRect(0, 0, tw, th);
        pill(x, oil ? 'charcoal' : label.bg, 20, 20, tw - 40, th - 40, 60);
        if (oil) {
          // an oil drop and two bands
          x.fillStyle = col('tangerine'); x.beginPath(); x.moveTo(tw / 2, 64); x.bezierCurveTo(tw / 2 + 30, 130, tw / 2 + 96, 176, tw / 2 + 96, 232); x.arc(tw / 2, 232, 96, 0, Math.PI); x.bezierCurveTo(tw / 2 - 96, 176, tw / 2 - 30, 130, tw / 2, 64); x.fill();
          fill(x, 'cream', 46, th - 62, tw - 92, 16);
        } else {
          word(x, label.word, tw / 2, th * 0.4, 130, 'berry', 400);
          x.fillStyle = col('lilac');
          for (const [bx, by, br] of [[130, 272, 34], [206, 290, 22], [268, 260, 44], [352, 288, 28], [404, 250, 16]]) { x.beginPath(); x.arc(bx, by, br, 0, 7); x.fill(); }
        }
      }, { transparent: true });
      g.add(at(mesh(new THREE.PlaneGeometry(w * 0.66, h * 0.46), mat, false), 0, h * 0.4, d / 2 + 0.006));
    } else {
      // the dimples pressed into the sides of a milk jug
      for (const s of [-1, 1]) { const ring = torus(0.2, 0.014, plastic('cream', { roughness: 0.6 }), 20, 4); ring.position.set(0, h * 0.4, s * (d / 2 + 0.002)); g.add(ring); }
    }
  }
  return ground(g);
}

// ---------------------------------------------------------------- jar

function jar({ tint = 'clear', lid = 'sunflower', label }) {
  const g = group();
  // a tall pasta sauce jar, with the last of the sauce still inside
  g.add(glassMesh(lathe([[0, 0.02], [0.3, 0], [0.37, 0.07], [0.37, 0.95], [0.34, 1.05], [0.27, 1.14], [0.26, 1.24]], 22), col(tint), { opacity: 0.2, inner: false }));
  g.add(mesh(lathe([[0, 0.05], [0.32, 0.05], [0.335, 0.09], [0.335, 0.22], [0, 0.25]], 20), matte('sauce', { roughness: 0.35 })));
  const mat = printed('jar-' + label.word, 1024, 256, (x, w, h) => {
    fill(x, label.bg, 0, 0, w, h);
    fill(x, 'cream', 0, 16, w, 12); fill(x, 'cream', 0, h - 28, w, 12);
    for (const cx of [0, w / 2, w]) word(x, label.word, cx, h * 0.54, 100, 'cream', 300);
    for (const cx of [w * 0.25, w * 0.75]) {
      x.fillStyle = col('sauce'); x.beginPath(); x.arc(cx, h * 0.55, 56, 0, 7); x.fill();
      x.fillStyle = col('sunflower'); for (let i = 0; i < 5; i++) { x.save(); x.translate(cx, h * 0.55 - 46); x.rotate(i * 1.256); x.beginPath(); x.ellipse(0, -16, 7, 19, 0, 0, 7); x.fill(); x.restore(); }
    }
  });
  g.add(at(mesh(cyl(0.376, 0.376, 0.46, 28, true, Math.PI), mat, false), 0, 0.57, 0));
  g.add(mesh(lathe([[0, 1.22], [0.29, 1.22], [0.305, 1.24], [0.305, 1.38], [0.28, 1.4], [0, 1.4]], 22), metal(lid, { metalness: 0.55 })));
  return ground(g);
}

// ---------------------------------------------------------------- flat paper

const lines = (x, l, t, w, n, gap, h, k, ragged = 0, seed = 3) => {
  const r = rng(seed); x.fillStyle = col(k) || k;
  for (let i = 0; i < n; i++) x.fillRect(l, t + i * gap, w * (1 - r() * ragged), h);
};

const PRINTS = {
  columns: (x, w, h, o) => {
    fill(x, 'newsprint', 0, 0, w, h);
    word(x, o.word, w / 2, 62, 64, 'charcoal', w - 60);
    fill(x, 'charcoal', 24, 102, w - 48, 5); fill(x, 'charcoal', 24, 114, w - 48, 2);
    pill(x, '#b9b29f', 30, 138, 296, 170, 6);
    x.fillStyle = col('charcoal'); x.beginPath(); x.moveTo(40, 296); x.lineTo(130, 200); x.lineTo(188, 254); x.lineTo(228, 224); x.lineTo(316, 296); x.fill();
    lines(x, 344, 140, 138, 13, 13.4, 5, '#38352b', 0.25, 4);
    for (let c = 0; c < 3; c++) { fill(x, 'charcoal', 30 + c * 154, 328, 120, 14); lines(x, 30 + c * 154, 354, 140, 22, 15, 5, '#38352b', 0.22, 9 + c); }
  },
  photo: (x, w, h, o) => {
    fill(x, o.color, 0, 0, w, h);
    word(x, o.word, w / 2, 92, 148, 'sunflower', w - 70);
    x.fillStyle = col('lilac'); x.beginPath(); x.arc(w / 2, 372, 168, 0, 7); x.fill();
    x.fillStyle = col('peach'); x.beginPath(); x.arc(w / 2, 336, 76, 0, 7); x.fill();
    x.fillStyle = col('charcoal'); x.beginPath(); x.arc(w / 2, 306, 86, Math.PI, 0); x.fill();
    x.fillStyle = col('tangerine'); x.beginPath(); x.ellipse(w / 2, 530, 148, 112, 0, Math.PI, 0); x.fill();
    pill(x, 'cream', 34, 520, 214, 26, 10); pill(x, 'cream', 34, 558, 300, 18, 8); pill(x, 'sunflower', 34, 590, 150, 18, 8);
    // gloss streak
    x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.moveTo(60, 0); x.lineTo(190, 0); x.lineTo(40, h); x.lineTo(0, h); x.lineTo(0, 190); x.fill();
  },
  lines: (x, w, h) => {
    fill(x, '#fdfbf4', 0, 0, w, h);
    fill(x, 'charcoal', 52, 56, 210, 22);
    for (let p = 0; p < 3; p++) lines(x, 52, 128 + p * 160, w - 104, 5, 25, 7, '#8b8f94', 0.2, 20 + p);
  },
  window: (x, w, h) => {
    fill(x, 'kraft', 0, 0, w, h);
    x.strokeStyle = '#8d6034'; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 0); x.lineTo(w / 2, h * 0.2); x.lineTo(w, 0); x.stroke();
    pill(x, '#eef5f7', 62, h * 0.46, w * 0.56, h * 0.34, 30);
    lines(x, 96, h * 0.53, w * 0.38, 3, 34, 11, '#5a4a3a', 0.25, 6);
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.moveTo(110, h * 0.47); x.lineTo(180, h * 0.47); x.lineTo(110, h * 0.79); x.lineTo(78, h * 0.79); x.fill();
    x.strokeStyle = '#fff6e5'; x.lineWidth = 9; roundRect(x, 62, h * 0.46, w * 0.56, h * 0.34, 30); x.stroke();
    pill(x, 'berry', w - 108, h * 0.1 + 24, 70, 82, 8); pill(x, 'cream', w - 94, h * 0.1 + 40, 42, 50, 21);
  },
  receiptLines: (x, w, h) => {
    fill(x, 'cream', 0, 0, w, h);
    fill(x, 'charcoal', w * 0.22, 40, w * 0.56, 34);
    lines(x, w * 0.24, 92, w * 0.52, 2, 26, 9, '#6d7075', 0.3, 2);
    const r = rng(12);
    x.fillStyle = col('charcoal');
    for (let i = 0; i < 17; i++) { const y = 180 + i * 38; x.fillRect(34, y, 90 + r() * 90, 10); x.fillRect(w - 84, y, 50, 10); }
    for (let i = 34; i < w - 34; i += 22) x.fillRect(i, 846, 12, 5);
    fill(x, 'charcoal', 34, 872, 110, 22); fill(x, 'charcoal', w - 128, 872, 94, 22);
    for (let i = 52; i < w - 52; i += 9) x.fillRect(i, 930, 2 + (i * 7) % 5, 54);
  },
  plain: (x, w, h, o) => {
    fill(x, o.color, 0, 0, w, h);
    // quilted dots and one brown stain
    x.fillStyle = 'rgba(160,150,128,.35)';
    for (let j = 18; j < h; j += 34) for (let i = 18; i < w; i += 34) { x.beginPath(); x.arc(i, j, 5, 0, 7); x.fill(); }
    if (o.stain) {
      for (const [cx, cy, rad, a] of [[w * 0.6, h * 0.56, 130, 0.95], [w * 0.36, h * 0.4, 70, 0.75], [w * 0.7, h * 0.28, 40, 0.7]]) {
        const gr = x.createRadialGradient(cx, cy, 4, cx, cy, rad);
        gr.addColorStop(0, `rgba(168,112,56,${a})`); gr.addColorStop(0.75, `rgba(184,132,74,${a * 0.75})`); gr.addColorStop(0.82, `rgba(150,96,44,${a * 0.9})`); gr.addColorStop(1, 'rgba(184,132,74,0)');
        x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, rad, 0, 7); x.fill();
      }
    }
  }
};

function sheet({ key, w, d, color = 'cream', print, fold = false, curl = 0, crumple = 0, thick = 0, stain = false, word: str }) {
  const long = print === 'receiptLines';
  const tw = long ? 384 : 512, th = long ? 1024 : Math.round(512 * d / w);
  const mat = printed('sheet-' + key, tw, th, (x, cw, ch) => PRINTS[print](x, cw, ch, { color, word: str, stain }), { roughness: print === 'photo' || long ? 0.25 : 0.9, side: THREE.DoubleSide });
  const edge = paper(print === 'columns' ? 'newsprint' : print === 'window' ? 'kraft' : 'white', { side: THREE.DoubleSide });
  const g = group();
  if (crumple) {
    // a used towel: scrunched toward the middle with deep folds
    const noise = (u, v) => hash(Math.round(u * 6) * 13.1 + Math.round(v * 6) * 7.7);
    g.add(surface(13, 13, (u, v) => {
      const x = (u - 0.5) * w, z = (0.5 - v) * d, e = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;
      const k = 1 - crumple * 0.32 * e * e;
      const y = 0.3 * (1 - e * e) + crumple * (0.2 * (noise(u, v) - 0.5) + 0.12 * Math.sin(u * 17 + v * 5) * Math.sin(v * 13));
      return [x * k + 0.05 * (noise(v, u) - 0.5), Math.max(0.02, y), z * k];
    }, mat));
    g.add(box(w * 0.44, 0.05, d * 0.3, edge, 0.12, 0.03, d * 0.26, 0.02));
  } else if (long) {
    // flat for most of its length, then rolled up at the far end
    const roll = 0.15, flat = d * (1 - curl * 0.55);
    g.add(surface(4, 40, (u, v) => {
      const s = v * d;                          // from the near end
      let y = 0.03 + 0.05 * Math.sin(v * 7) * (1 - v), z = d / 2 - Math.min(s, flat);
      if (s > flat) { const a = (s - flat) / roll; y += roll * (1 - Math.cos(a)) * (1 - a * 0.03); z -= roll * Math.sin(a) * (1 - a * 0.03); }
      return [(u - 0.5) * w, y, z];
    }, mat));
  } else {
    const top = surface(12, 12, (u, v) => [(u - 0.5) * w, thick + (curl ? curl * 0.22 * Math.pow(u, 3) + curl * 0.16 * Math.pow(Math.max(0, 0.5 - v) * 2, 2) : 0) + (fold ? 0.03 * Math.sin(Math.PI * u) : 0), (0.5 - v) * d], mat);
    g.add(top);
    if (thick) g.add(box(w - 0.012, thick - 0.008, d - 0.012, edge, 0, thick / 2 - 0.002, 0, 0.012));
    else g.add(box(w * 0.985, 0.012, d * 0.985, edge, 0.012, -0.02, 0.012, 0.005));
    if (fold) {
      // the pages underneath, showing past the fold
      for (let i = 0; i < 3; i++) g.add(box(w * (0.99 - i * 0.012), 0.022, d * 0.97, paper(i % 2 ? 'cream' : 'newsprint'), 0.03 + i * 0.022, -0.03 - i * 0.03, 0.02 * i, 0.008));
      const spine = mesh(cyl(0.06, 0.06, w * 0.99, 10).rotateZ(Math.PI / 2), paper('newsprint')); spine.position.set(0, -0.03, -d / 2); g.add(spine);
    }
    if (print === 'photo') g.add(box(0.05, thick + 0.012, d - 0.01, gloss('cream'), -w / 2 + 0.022, thick / 2, 0, 0.012));
    if (print === 'window') {
      const win = mesh(new THREE.PlaneGeometry(w * 0.54, d * 0.32).rotateX(-Math.PI / 2), clearFilm({ opacity: 0.34 }), false);
      win.position.set(-w * 0.5 + w * (62 / 512) + w * 0.28, thick + 0.014, -d * 0.5 + d * 0.63); g.add(win);
    }
  }
  g.rotation.y = 0.0;
  return ground(g);
}

// ---------------------------------------------------------------- boxes and tubes

function cardBox({ style }) {
  const g = group();
  if (style === 'bag') {
    // a brown paper grocery bag, standing open
    const w = 0.92, h = 1.18, d = 0.56;
    const kraft = paper('kraft', { side: THREE.DoubleSide }), shade = paper('amber', { side: THREE.DoubleSide });
    const wall = (len, depthSign, axis, inward) => surface(10, 8, (u, v) => {
      const a = (u - 0.5) * len;
      const crease = inward ? -depthSign * 0.1 * v * Math.max(0, 1 - Math.abs(u - 0.5) * 2.4) : depthSign * 0.015 * Math.sin(u * 9) * v;
      const zig = v > 0.99 ? (Math.round(u * 10) % 2 ? 0.035 : 0) : 0;
      const off = (axis === 'x' ? d / 2 : w / 2) * depthSign + crease;
      return axis === 'x' ? [a, v * h + zig, off] : [off, v * h + zig, a];
    }, kraft);
    g.add(wall(w, 1, 'x'), wall(w, -1, 'x'), wall(d, 1, 'z', true), wall(d, -1, 'z', true));
    g.add(box(w - 0.02, 0.03, d - 0.02, shade, 0, 0.02, 0));
    g.add(box(w - 0.02, 0.016, 0.012, shade, 0, 0.2, d / 2 + 0.008, 0.004));
    for (const s of [-1, 1]) g.add(tube([[s * (w / 2 - 0.09), 0.02, d / 2 + 0.012], [s * (w / 2 + 0.002), 0.22, d / 2 + 0.012], [s * (w / 2 - 0.02), h - 0.02, d / 2 + 0.012]], 0.007, shade, 10, 4));
  } else {
    // a shoebox with its lid sitting a little askew
    const card = paper('kraft'), lidMat = paper('tangerine');
    g.add(box(1.36, 0.46, 0.76, card, 0, 0.23, 0, 0.025));
    const side = printed('shoebox', 512, 128, (x, w, h) => {
      fill(x, 'kraft', 0, 0, w, h);
      word(x, 'STRIDE', w * 0.4, h * 0.52, 70, 'charcoal', 300);
      pill(x, 'cream', w - 132, 24, 100, 78, 10); lines(x, w - 118, 40, 72, 4, 14, 6, '#2b2f33', 0.3, 8);
    });
    g.add(at(mesh(new THREE.PlaneGeometry(1.28, 0.32), side, false), 0, 0.19, 0.384));
    const lid = group(box(1.44, 0.17, 0.84, lidMat, 0, 0, 0, 0.025));
    const topMat = printed('shoebox-top', 512, 300, (x, w, h) => {
      fill(x, 'tangerine', 0, 0, w, h);
      word(x, 'STRIDE', w / 2, h * 0.44, 108, 'cream', 400);
      x.strokeStyle = col('cream'); x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.moveTo(96, 224); x.quadraticCurveTo(250, 268, 420, 200); x.stroke();
    });
    lid.add(at(mesh(new THREE.PlaneGeometry(1.34, 0.76).rotateX(-Math.PI / 2), topMat, false), 0, 0.09, 0));
    lid.position.set(0.04, 0.5, 0.02); lid.rotation.set(0.03, 0.1, 0.035); g.add(lid);
  }
  return ground(g);
}

function rollTube({ r = 0.26, h = 0.74 }) {
  const wallT = 0.014;
  const mat = printed('tp', 256, 256, (x, w, hh) => {
    fill(x, 'kraft', 0, 0, w, hh);
    x.strokeStyle = 'rgba(141,96,52,.75)'; x.lineWidth = 3;
    for (let i = -1; i < 2; i++) { x.beginPath(); x.moveTo(0, i * 256); x.lineTo(w, i * 256 + 256); x.stroke(); }
    const rr = rng(4); x.fillStyle = 'rgba(141,96,52,.28)'; for (let i = 0; i < 260; i++) x.fillRect(rr() * w, rr() * hh, 3, 2);
  }, { roughness: 0.95, side: THREE.FrontSide });
  const g = group(mesh(cyl(r, r, h, 28, true), mat), mesh(cyl(r - wallT, r - wallT, h, 28, true), M.std(col('bark'), { roughness: 1, side: THREE.BackSide })));
  for (const s of [-1, 1]) { const lip = torus(r - wallT / 2, wallT * 0.62, paper('kraft'), 28, 4); lip.rotation.x = Math.PI / 2; lip.position.y = s * h / 2; g.add(lip); }
  g.rotation.set(0, 0.62, Math.PI / 2);
  return ground(group(g));
}

// ---------------------------------------------------------------- films

function film({ kind }) {
  const g = group();
  if (kind === 'sack') {
    // an empty bread bag: a long clear sleeve, tied at one end
    const clearMat = clearFilm({ opacity: 0.46 });
    const radius = t => t < 0.62 ? 0.34 - 0.05 * Math.sin(t * 9) * t : t < 0.8 ? lerp(0.3, 0.05, smooth(t, 0.62, 0.8)) : lerp(0.05, 0.24, smooth(t, 0.8, 1));
    g.add(surface(26, 14, (u, v) => {
      const a = v * Math.PI * 2, rr = radius(u) * (1 + 0.1 * Math.sin(a * 5 + u * 21) + (u > 0.82 ? 0.28 * Math.sin(a * 7) : 0));
      return [(u - 0.5) * 1.7, rr * Math.sin(a) * 0.72 + 0.26, rr * Math.cos(a)];
    }, clearMat));
    const print = printed('loaf', 384, 256, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      pill(x, 'sunflower', 16, 28, w - 32, h - 56, 100);
      word(x, 'LOAF', w / 2, h * 0.5, 106, 'charcoal', 290);
    }, { transparent: true, side: THREE.DoubleSide });
    g.add(surface(10, 8, (u, v) => { const a = lerp(0.2, 2.2, v), rr = 0.348; return [(u - 0.5) * 0.76 - 0.28, rr * Math.sin(a) * 0.75 + 0.262, rr * Math.cos(a) * 1.04]; }, print));
    const tie = torus(0.07, 0.028, gloss('kraft'), 16, 5); tie.rotation.y = Math.PI / 2; tie.position.set((0.8 - 0.5) * 1.7, 0.26, 0); g.add(tie);
    for (const s of [-1, 1]) g.add(tube([[0.51, 0.31, 0], [0.55, 0.42, s * 0.05], [0.52, 0.5, s * 0.16]], 0.016, gloss('kraft'), 8, 4));
    // creases that catch the light
    for (const [a0, z] of [[0.15, 0.24], [-0.5, -0.1], [-0.1, 0.1]]) g.add(tube([[a0 - 0.2, 0.48, z], [a0, 0.52, z * 0.6], [a0 + 0.22, 0.47, z * 0.9]], 0.007, M.std('#ffffff', { roughness: 0.3 }), 8, 4));
  } else if (kind === 'zip') {
    const w = 1.1, h = 1.2;
    const puff = (u, v, s) => s * (0.02 + 0.09 * Math.sin(Math.PI * u) * Math.sin(Math.PI * clamp(v * 1.12))) + s * 0.012 * Math.sin(u * 13 + v * 7);
    for (const s of [-1, 1]) g.add(surface(12, 12, (u, v) => [(u - 0.5) * w, v * h, puff(u, v, s)], clearFilm({ opacity: 0.3 })));
    const edge = M.std('#f4f9fc', { roughness: 0.25 });
    g.add(tube([[-w / 2, h, 0], [-w / 2, 0.04, 0], [-w / 2 + 0.06, 0, 0], [w / 2 - 0.06, 0, 0], [w / 2, 0.04, 0], [w / 2, h, 0]], 0.018, edge, 40, 5));
    g.add(box(w + 0.02, 0.05, 0.06, gloss('lilac'), 0, h - 0.13, 0, 0.018));
    g.add(box(w + 0.02, 0.026, 0.05, gloss('berry'), 0, h - 0.21, 0, 0.01));
    g.add(box(0.1, 0.11, 0.09, gloss('lilac'), w * 0.34, h - 0.13, 0, 0.03));
    g.add(box(w, 0.016, 0.02, edge, 0, h, 0, 0.006));
    for (const [x0, y0] of [[-0.34, 0.3], [-0.22, 0.52]]) g.add(tube([[x0, y0, 0.12], [x0 + 0.12, y0 + 0.18, 0.13], [x0 + 0.2, y0 + 0.34, 0.11]], 0.008, M.std('#ffffff', { roughness: 0.2 }), 8, 4));
  } else if (kind === 'pillows') {
    const clearMat = clearFilm({ opacity: 0.52 }), seal = M.std('#dfeaf2', { roughness: 0.3, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.46;
      const cell = mesh(softBox(0.4, 0.26, 0.74, 0.12, 6, 4, 8, v => {
        const ex = Math.min(1, Math.abs(v.x) / 0.2), ez = Math.min(1, Math.abs(v.z) / 0.37);
        v.y *= 0.2 + 0.95 * Math.sqrt(Math.max(0, 1 - ex ** 4)) * Math.sqrt(Math.max(0, 1 - ez ** 4));
      }), clearMat, false);
      cell.position.set(x, 0.15 + (i % 2) * 0.015, 0); cell.rotation.z = (i % 2 ? -1 : 1) * 0.03; g.add(cell);
      g.add(tube([[x - 0.1, 0.27, -0.18], [x - 0.12, 0.29, 0.02], [x - 0.09, 0.27, 0.2]], 0.014, M.std('#ffffff', { roughness: 0.2 }), 8, 4));
      for (const s of [-1, 1]) g.add(box(0.42, 0.016, 0.07, seal, x, 0.15, s * 0.4, 0.007));
    }
    for (let i = 0; i < 5; i++) g.add(box(0.06, 0.018, 0.84, seal, (i - 2) * 0.46, 0.15, 0, 0.007));
  } else if (kind === 'mailer') {
    const bag = M.phys(col('cream'), { roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 });
    g.add(mesh(softBox(1.5, 0.2, 1.1, 0.06, 20, 3, 14, v => {
      const ex = Math.min(1, Math.abs(v.x) / 0.75), ez = Math.min(1, Math.abs(v.z) / 0.55);
      v.y *= 0.22 + 0.9 * (1 - ex ** 6) * (1 - ez ** 6);
      v.y += 0.018 * Math.sin(v.x * 17 + v.z * 9) * Math.sin(v.z * 13) * (v.y > 0 ? 1 : 0);
    }), bag));
    // the glued flap and the heat seals
    g.add(box(1.48, 0.02, 0.2, M.phys(col('peach'), { roughness: 0.3, clearcoat: 0.6 }), 0, 0.062, -0.4, 0.008));
    for (const s of [-1, 1]) g.add(box(0.05, 0.03, 1.08, gloss('cream'), s * 0.73, 0.015, 0, 0.012));
    const patch = printed('mailer', 384, 256, (x, w, h) => {
      fill(x, 'charcoal', 0, 0, w, h); pill(x, 'cream', 16, 16, w - 32, h - 32, 8);
      lines(x, 36, 40, 220, 3, 28, 11, '#2b2f33', 0.3, 31);
      fill(x, 'charcoal', 280, 36, 70, 70);
      x.fillStyle = col('charcoal'); for (let i = 40; i < w - 44; i += 10) x.fillRect(i, 144, 2 + (i * 7) % 6, 76);
    });
    g.add(at(mesh(new THREE.PlaneGeometry(0.68, 0.45).rotateX(-Math.PI / 2), patch, false), 0.08, 0.124, 0.08));
  } else {
    // used cling wrap: a crumpled ball with a loose tail
    const crumpled = new THREE.IcosahedronGeometry(0.5, 2);
    deform(crumpled, v => { const k = 0.72 + 0.46 * hash(Math.round(v.x * 40) * 3.1 + Math.round(v.y * 40) * 5.7 + Math.round(v.z * 40) * 9.2); v.multiplyScalar(k); v.y *= 0.84; });
    crumpled.computeVertexNormals();
    g.add(at(mesh(crumpled, clearFilm({ opacity: 0.4, flatShading: true }), false), 0, 0.4, 0));
    const core = crumpled.clone().scale(0.62, 0.62, 0.62); core.rotateY(1.7);
    g.add(at(mesh(core, clearFilm({ opacity: 0.34, flatShading: true }), false), 0.02, 0.4, 0));
    // the edges of the folds
    const edges = new THREE.EdgesGeometry(crumpled, 24).attributes.position;
    const crease = M.std('#ffffff', { roughness: 0.25 });
    for (let i = 0; i < edges.count; i += 2 * 11) {
      const a = new THREE.Vector3().fromBufferAttribute(edges, i), b = new THREE.Vector3().fromBufferAttribute(edges, i + 1);
      a.y += 0.4; b.y += 0.4;
      g.add(tube([a.toArray(), b.toArray()], 0.008, crease, 1, 3));
    }
    g.add(surface(8, 8, (u, v) => [0.3 + u * 0.55, 0.02 + 0.2 * (1 - u) * (1 - u) + 0.05 * Math.sin(v * 9 + u * 5), (v - 0.5) * (0.35 + u * 0.35)], clearFilm({ opacity: 0.45 })));
  }
  return ground(g);
}

// ---------------------------------------------------------------- pouches

function pouch({ kind, color, word: str }) {
  const g = group();
  if (kind === 'twist') {
    const wrapper = printed('candy', 512, 256, (x, w, h) => {
      fill(x, color, 0, 0, w, h);
      x.fillStyle = col('sunflower');
      for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(i * 64 + (j % 2) * 32, 26 + j * 68, 12, 0, 7); x.fill(); }
      for (const cx of [0, w / 2, w]) { pill(x, 'cream', cx - 108, h / 2 - 46, 216, 92, 44); word(x, str, cx, h / 2 + 2, 60, color, 184); }
    }, { roughness: 0.22, metalness: 0.35 });
    const body = new THREE.SphereGeometry(0.34, 18, 12);
    body.rotateY(-Math.PI / 2);
    deform(body, v => { v.x *= 1.45; v.y *= 0.82; v.z *= 0.86; });
    g.add(at(mesh(body, wrapper), 0, 0.3, 0));
    const twistMat = M.std(col(color), { roughness: 0.2, metalness: 0.55, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      g.add(surface(6, 10, (u, v) => {
        const a = (v - 0.5) * 2, spread = 0.05 + u * 0.28;
        return [s * (0.46 + u * 0.38 + (u > 0.99 ? (Math.round(v * 10) % 2) * 0.06 : 0)), 0.3 + a * spread * Math.cos(u * 1.3) + 0.035 * Math.sin(v * 28), a * spread * Math.sin(u * 1.3) + 0.03 * Math.cos(v * 28)];
      }, twistMat));
      const knot = torus(0.06, 0.03, twistMat, 14, 5); knot.rotation.y = Math.PI / 2; knot.position.set(s * 0.48, 0.3, 0); g.add(knot);
    }
  } else {
    const w = 0.84, h = 1.16;
    const front = printed('juice', 384, 512, (x, tw, th) => {
      fill(x, color, 0, 0, tw, th);
      word(x, str, tw / 2, 124, 150, 'cream', 320);
      x.fillStyle = col('sunflower'); x.beginPath(); x.arc(tw / 2, 330, 118, 0, 7); x.fill();
      x.fillStyle = col('cream'); x.beginPath(); x.arc(tw / 2, 330, 96, 0, 7); x.fill();
      for (let i = 0; i < 8; i++) { x.fillStyle = col('tangerine'); x.beginPath(); x.moveTo(tw / 2, 330); x.arc(tw / 2, 330, 84, i * 0.785 + 0.06, i * 0.785 + 0.72); x.fill(); }
      fill(x, 'berry', 0, 468, tw, 22);
    }, { roughness: 0.28, metalness: 0.3, side: THREE.DoubleSide });
    const silver = metal('steel', { side: THREE.DoubleSide, roughness: 0.28 });
    for (const s of [-1, 1]) g.add(surface(10, 14, (u, v) => {
      const belly = Math.sin(Math.PI * u) * Math.pow(Math.sin(Math.PI * clamp(v * 0.86 + 0.14)), 0.8);
      return [(s > 0 ? u - 0.5 : 0.5 - u) * w * (1 - 0.16 * v), v * h, s * (0.008 + 0.2 * belly * (1 - v * 0.35))];
    }, s > 0 ? front : silver));
    g.add(box(w * 0.86, 0.09, 0.03, silver, 0, h + 0.03, 0, 0.012));
    g.add(box(w + 0.02, 0.045, 0.1, silver, 0, 0.02, 0, 0.018));
    g.add(tube([[0.12, h - 0.1, 0.02], [0.22, h + 0.24, 0.03], [0.28, h + 0.4, 0.04], [0.46, h + 0.5, 0.05]], 0.036, gloss('cream'), 18, 6));
    g.add(at(mesh(new THREE.CircleGeometry(0.07, 14), M.std(col('charcoal'), { roughness: 0.8 }), false), 0.13, h - 0.13, 0.135));
  }
  return ground(g);
}

// ---------------------------------------------------------------- cups and mugs

function cup({ kind }) {
  const g = group();
  if (kind === 'mug') {
    const glaze = M.phys(col('tangerine'), { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
    const notchAt = 0.55;
    const chip = v => {
      const a = Math.atan2(v.x, v.z) - notchAt;
      if (v.y > 0.7) v.y -= 0.22 * Math.max(0, 1 - Math.abs(a) / 0.34) * (1 + 0.2 * Math.sin(a * 31));
    };
    g.add(mesh(deform(lathe([[0, 0], [0.37, 0], [0.42, 0.05], [0.43, 0.86]], 36), chip), glaze));
    g.add(mesh(deform(lathe([[0.43, 0.86], [0.4, 0.88], [0.37, 0.85]], 36), chip), paper('white')));
    g.add(mesh(deform(lathe([[0.37, 0.85], [0.36, 0.12], [0, 0.1]], 36), chip), M.phys(col('cream'), { roughness: 0.25, side: THREE.DoubleSide })));
    const handle = torus(0.24, 0.065, glaze, 18, 7, Math.PI * 1.15); handle.rotation.z = -Math.PI * 0.575; handle.position.set(0.43, 0.46, 0); g.add(handle);
    // the chipped-off piece
    const shard = slab([[0, 0], [0.19, 0.03], [0.1, 0.17]], 0.035, glaze); shard.rotation.set(-Math.PI / 2, 0, 0.7); shard.position.set(0.36, 0.02, 0.5); g.add(shard);
    g.rotation.y = -0.15;
  } else if (kind === 'pod') {
    const shell = M.phys(col('charcoal'), { roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide });
    g.add(mesh(lathe([[0, 0], [0.29, 0], [0.32, 0.03], [0.4, 0.55], [0.41, 0.6], [0.5, 0.6], [0.5, 0.65], [0, 0.65]], 28), shell));
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const rib = box(0.025, 0.46, 0.03, shell, Math.sin(a) * 0.355, 0.29, Math.cos(a) * 0.355, 0.01); rib.rotation.set(0, a, 0); rib.rotateX(0.145); g.add(rib); }
    const foil = printed('podfoil', 256, 256, (x, w, h) => {
      fill(x, 'steel', 0, 0, w, h);
      x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3; for (let i = -w; i < w; i += 18) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + w, h); x.stroke(); }
      x.fillStyle = col('berry'); x.beginPath(); x.arc(w / 2, h / 2, 62, 0, 7); x.fill();
      x.fillStyle = col('cream'); x.beginPath(); x.ellipse(w / 2, h / 2, 22, 34, 0.5, 0, 7); x.fill();
    }, { metalness: 0.75, roughness: 0.28 });
    const top = new THREE.CircleGeometry(0.485, 28).rotateX(-Math.PI / 2);
    g.add(at(mesh(top, foil), 0, 0.657, 0));
  } else {
    // a pleated paper filter holding wet grounds
    const pleat = (u, v) => {
      const a = u * Math.PI * 2, r = lerp(0.26, 0.62, v) * (1 + 0.09 * v * Math.abs(Math.sin(a * 12)) - 0.04 * v);
      return [Math.sin(a) * r, v * 0.72 + (v > 0.99 ? 0.035 * Math.abs(Math.sin(a * 12)) : 0), Math.cos(a) * r];
    };
    g.add(surface(96, 2, pleat, paper('cream', { side: THREE.DoubleSide })));
    g.add(at(mesh(new THREE.CircleGeometry(0.27, 24).rotateX(-Math.PI / 2), paper('husk')), 0, 0.01, 0));
    const mound = new THREE.SphereGeometry(0.52, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    deform(mound, v => { v.y *= 0.34; v.y += 0.03 * Math.sin(v.x * 23) * Math.sin(v.z * 19); });
    mound.computeVertexNormals();
    g.add(at(mesh(mound, matte('grounds', { roughness: 0.95, flatShading: true })), 0, 0.54, 0));
  }
  return ground(g);
}

// ---------------------------------------------------------------- food and yard scraps

const stemTone = () => matte('frond');
function food({ kind }) {
  const g = group();
  const r = rng(kind.length * 977 + kind.charCodeAt(0));
  if (kind === 'peel') {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, a = t * Math.PI * 3.6, rad = 0.62 - 0.34 * t; pts.push([Math.cos(a) * rad, 0.06 + t * 0.52 + 0.05 * Math.sin(a * 2), Math.sin(a) * rad]); }
    g.add(ribbon(pts, 0.36, M.phys(col('tangerine'), { roughness: 0.62 }), paper('cream'), 0.05, 56));
    for (let i = 2; i < 13; i += 1) { const [x, y, z] = pts[i]; g.add(ball(0.014, matte('amber'), x * 1.02, y + 0.075, z * 1.02, 5, 4)); }
    const navel = ball(0.07, M.phys(col('tangerine'), { roughness: 0.6 }), pts[14][0], pts[14][1] + 0.02, pts[14][2], 8, 6); navel.scale.y = 0.6; g.add(navel);
    g.add(box(0.05, 0.05, 0.05, matte('bark'), pts[14][0], pts[14][1] + 0.07, pts[14][2], 0.015));
  } else if (kind === 'shells') {
    const dome = (k, radius, x, y, z, rx, rz, seed) => {
      const geo = new THREE.SphereGeometry(radius, 20, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
      // a jagged broken edge
      deform(geo, v => { if (v.y < radius * 0.22) { const a = Math.atan2(v.z, v.x); v.y += radius * 0.3 * (Math.round((a + 3.2) * 20 / 6.283) % 2 ? 1 : -0.1) + radius * 0.14 * Math.sin(a * 3 + seed); } });
      geo.computeVertexNormals();
      const shellGroup = group(mesh(geo, M.std(col(k), { roughness: 0.6, side: THREE.FrontSide })), mesh(geo.clone().scale(0.965, 0.965, 0.965), M.std(col(k === 'cream' ? 'white' : 'peach'), { roughness: 0.4, side: THREE.BackSide })));
      shellGroup.position.set(x, y, z); shellGroup.rotation.set(rx, 0, rz); return shellGroup;
    };
    g.add(dome('cream', 0.38, -0.4, 0.34, 0.05, Math.PI, 0.18, 1));
    g.add(dome('husk', 0.36, 0.38, 0.12, -0.12, -0.12, -0.32, 2));
    g.add(dome('peach', 0.34, 0.14, 0.3, 0.42, 2.35, -0.3, 3));
    for (let i = 0; i < 6; i++) { const chip = slab([[0, 0], [0.13, 0.02], [0.05, 0.11]], 0.018, matte(i % 2 ? 'cream' : 'husk')); chip.rotation.set(-Math.PI / 2, 0, r() * 6); chip.position.set((r() - 0.5) * 1.2, 0.015, 0.2 + (r() - 0.5) * 0.7); g.add(chip); }
  } else if (kind === 'crust') {
    // the stale heel of a loaf: brown crust round a dry crumb, with a bite gone
    const outline = [[-0.5, -0.5], [0.5, -0.5], [0.52, 0.1], [0.66, 0.26], [0.58, 0.46], [0.4, 0.53], [0.3, 0.38], [0.18, 0.5], [0.12, 0.34], [-0.02, 0.5], [-0.24, 0.58], [-0.56, 0.48], [-0.66, 0.28], [-0.52, 0.1]];
    const crumbTex = printed('crumb', 256, 256, (x, w, h) => {
      fill(x, '#f3e3bf', 0, 0, w, h);
      const rr = rng(5); for (let i = 0; i < 120; i++) { x.fillStyle = rr() > 0.5 ? '#d9bd84' : '#fff6e5'; x.beginPath(); x.ellipse(rr() * w, rr() * h, 2 + rr() * 7, 2 + rr() * 5, rr() * 3, 0, 7); x.fill(); }
    }, { roughness: 1 });
    crumbTex.map.wrapS = crumbTex.map.wrapT = THREE.RepeatWrapping;
    const crustMat = paper('amber', { bumpScale: 2 });
    g.add(slab(outline, 0.26, [paper('kraft'), crustMat], 0.035));
    const face = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * 0.84, y * 0.84))));
    g.add(at(mesh(face, crumbTex), 0, 0, 0.169));
    g.rotation.x = -1.18; g.rotation.y = 0.0;
    const crumbs = group(g);
    for (let i = 0; i < 7; i++) crumbs.add(ball(0.025 + r() * 0.025, paper('husk'), 0.5 + r() * 0.35, -0.2, 0.2 + r() * 0.5, 5, 4));
    return ground(crumbs);
  } else if (kind === 'cob') {
    const kernels = printed('cob', 512, 256, (x, w, h) => {
      fill(x, '#d9bd6a', 0, 0, w, h);
      for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) pill(x, (i * 7 + j * 3) % 5 === 0 ? '#f4e6bc' : 'paleYellow', i * 32 + (j % 2) * 16 + 3, j * 32 + 3, 26, 26, 11);
    }, { roughness: 0.6 });
    const cobGeo = lathe([[0, 0], [0.15, 0.03], [0.25, 0.2], [0.27, 0.7], [0.23, 1.15], [0.14, 1.42], [0, 1.5]], 18);
    deform(cobGeo, v => { const k = 1 + 0.07 * Math.abs(Math.sin(Math.atan2(v.x, v.z) * 8)) + 0.035 * Math.abs(Math.sin(v.y * 26)); v.x *= k; v.z *= k; });
    smoothNormals(cobGeo);
    const cob = mesh(cobGeo, kernels); cob.rotation.z = -Math.PI / 2; cob.position.set(-0.75, 0.3, 0); g.add(cob);
    for (const [a, lift, k] of [[0.5, 0.35, 'husk'], [-0.45, 0.2, 'kraft'], [0.05, -0.05, 'husk']]) {
      g.add(ribbon([[-0.72, 0.3, 0], [-0.88, 0.34 + lift * 0.4, a * 0.4], [-1.08, 0.18 + lift, a * 0.8], [-1.35, 0.06 + lift * 0.6, a * 1.05]], 0.26, paper(k), paper('paleYellow'), 0.012, 12));
    }
    g.add(at(mesh(cyl(0.06, 0.09, 0.14, 10).rotateZ(Math.PI / 2), matte('husk')), -0.8, 0.3, 0));
  } else if (kind === 'rind') {
    // a spent slice of cantaloupe: netted skin, a pale layer, a thin orange edge
    const crescent = (outer, inner, a0 = Math.PI * 1.06, a1 = Math.PI * 1.94, n = 18) => {
      const pts = [];
      for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); pts.push([Math.cos(a) * outer, Math.sin(a) * outer]); }
      for (let i = n; i >= 0; i--) { const t = i / n, a = lerp(a0, a1, t), rr = lerp(outer, inner, Math.pow(Math.sin(Math.PI * clamp(t * 0.96 + 0.02)), 0.5)); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
      return pts;
    };
    const net = printed('net', 256, 256, (x, w, h) => {
      fill(x, 'netted', 0, 0, w, h);
      x.strokeStyle = '#f3e3bf'; x.lineWidth = 6; const rr = rng(8);
      for (let i = 0; i < 46; i++) { let px = rr() * w, py = rr() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 3; k++) { px += (rr() - 0.5) * 90; py += (rr() - 0.5) * 90; x.lineTo(px, py); } x.stroke(); }
    }, { roughness: 0.9 });
    net.map.wrapS = net.map.wrapT = THREE.RepeatWrapping; net.map.repeat.set(2.2, 2.2);
    g.add(slab(crescent(0.92, 0.7), 0.44, [net, net]));
    g.add(slab(crescent(0.86, 0.62), 0.452, paper('paleYellow')));
    g.add(slab(crescent(0.755, 0.56), 0.464, M.phys(col('tangerine'), { roughness: 0.45 })));
    for (let i = 0; i < 5; i++) { const seed = ball(0.032, paper('cream'), -0.28 + i * 0.13 + r() * 0.05, -0.6 + 0.4 * (i - 2) ** 2 * 0.05 + 0.04, 0.24, 6, 4); seed.scale.set(1.5, 0.8, 0.6); g.add(seed); }
    g.rotation.x = -0.35;
    return ground(group(g));
  } else if (kind === 'pit') {
    const half = new THREE.SphereGeometry(0.46, 22, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    // pear shaped: long, and narrow toward the stalk end
    const pear = v => { const t = v.x / 0.46; v.x *= 1.45; v.z *= 0.9 - 0.34 * Math.max(0, -t); v.y *= 0.8 * (1 - 0.3 * Math.max(0, -t)); };
    deform(half, v => { pear(v); v.multiplyScalar(1 + 0.04 * Math.sin(v.x * 31) * Math.sin(v.z * 27) * Math.sin(v.y * 29 + 1)); });
    half.computeVertexNormals();
    const shell = group(
      mesh(half, matte('avoSkin', { roughness: 0.62, flatShading: true })),
      mesh(half.clone().scale(0.93, 0.9, 0.93), M.std(col('avoFlesh'), { roughness: 0.6, side: THREE.BackSide })));
    const rimPts = [];
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, v = new THREE.Vector3(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45); pear(v); rimPts.push([v.x, 0, v.z]); }
    shell.add(tube(rimPts, 0.028, matte('avoSkin'), 56, 5, true));
    // the hollow where the pit sat
    const hollow = ball(0.2, matte('husk'), 0.14, -0.29, 0, 14, 7); hollow.scale.set(1, 0.22, 1); shell.add(hollow);
    shell.position.set(-0.28, 0.5, -0.1); shell.rotation.set(0.62, 0.28, 0.22); g.add(shell);
    const stone = ball(0.25, M.phys(col('kraft'), { roughness: 0.42, clearcoat: 0.5 }), 0.55, 0.25, 0.36, 16, 11); stone.scale.set(1, 1.1, 1); g.add(stone);
    g.add(tube([[0.55, 0.52, 0.36], [0.67, 0.42, 0.49], [0.74, 0.23, 0.5]], 0.012, matte('bark'), 10, 4));
  } else if (kind === 'tops') {
    const stub = mesh(lathe([[0, 0], [0.045, 0.03], [0.09, 0.2], [0.15, 0.5], [0.2, 0.72], [0.19, 0.78], [0.1, 0.82], [0, 0.82]], 16), M.phys(col('tangerine'), { roughness: 0.55 }));
    stub.rotation.z = -Math.PI / 2; stub.position.set(-1.22, 0.2, 0); g.add(stub);
    for (const [x, rr] of [[-1.0, 0.093], [-0.84, 0.123], [-0.66, 0.166]]) { const ring = torus(rr, 0.008, matte('amber'), 16, 3, Math.PI * 1.3); ring.rotation.set(-0.4, Math.PI / 2, 0); ring.position.set(x, 0.2, 0); g.add(ring); }
    g.add(at(mesh(cyl(0.085, 0.11, 0.09, 12).rotateZ(Math.PI / 2), stemTone()), -0.4, 0.2, 0));
    const stem = matte('frond');
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * 0.26, len = 0.9 + r() * 0.3;
      const tip = [-0.42 + Math.cos(a) * len, 0.12 + r() * 0.34, Math.sin(a) * len];
      const mid = [-0.42 + Math.cos(a) * len * 0.5, 0.36 + r() * 0.16, Math.sin(a) * len * 0.45];
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.45, 0.2, 0), new THREE.Vector3(...mid), new THREE.Vector3(...tip)]);
      g.add(mesh(new THREE.TubeGeometry(curve, 8, 0.022, 4), stem));
      for (let k = 3; k <= 6; k++) {
        const q = curve.getPoint(k / 6);
        for (const s of [-1, 1]) { const leaflet = mesh(new THREE.ConeGeometry(0.045, 0.19, 4), stem); leaflet.position.set(q.x + 0.03, q.y + 0.015, q.z + s * 0.065); leaflet.rotation.set(s * 1.2, -a, -1.0); g.add(leaflet); }
      }
    }
  } else if (kind === 'peels') {
    const skin = () => paper('kraft', { bumpScale: 2 }), flesh = () => paper('cream');
    const curls = [
      [[-0.78, 0.1, 0.1], [-0.5, 0.34, 0.34], [-0.14, 0.12, 0.3], [0.02, 0.2, 0.02]],
      [[-0.16, 0.08, -0.38], [0.18, 0.3, -0.42], [0.46, 0.1, -0.2], [0.28, 0.16, 0.06], [0.06, 0.3, -0.08]],
      [[0.14, 0.06, 0.4], [0.46, 0.28, 0.34], [0.74, 0.1, 0.08], [0.56, 0.22, -0.16]],
      [[-0.54, 0.08, -0.3], [-0.38, 0.3, -0.05], [-0.1, 0.42, -0.1], [0.12, 0.26, 0.2]]
    ];
    curls.forEach(c => g.add(ribbon(c, 0.27, skin(), flesh(), 0.028, 18)));
    for (let i = 0; i < 9; i++) g.add(ball(0.018, matte('bark'), -0.6 + r() * 1.2, 0.2 + r() * 0.16, (r() - 0.5) * 0.6, 5, 4));
  } else if (kind === 'leaves') {
    const outline = [[0, -0.34], [0.07, -0.2], [0.24, -0.22], [0.18, -0.07], [0.32, 0.04], [0.17, 0.09], [0.2, 0.25], [0.07, 0.19], [0, 0.38], [-0.07, 0.19], [-0.2, 0.25], [-0.17, 0.09], [-0.32, 0.04], [-0.18, -0.07], [-0.24, -0.22], [-0.07, -0.2]];
    const places = [[-0.42, 0.04, 0.14, 0.4], [0.42, 0.05, 0.18, -0.9], [0.02, 0.08, -0.34, 2.4], [-0.18, 0.15, 0.34, 1.5], [0.26, 0.18, -0.08, 0.6], [-0.28, 0.24, -0.1, -1.9], [0.04, 0.34, 0.1, -0.3]];
    places.forEach(([x, y, z, a], i) => {
      const k = ['tangerine', 'sunflower', 'kraft'][i % 3];
      const geo = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([px, py]) => new THREE.Vector2(px * 1.16, py * 1.16))), 2);
      deform(geo, v => { v.z = 0.2 * v.x * v.x + 0.12 * v.y * v.y; });
      geo.computeVertexNormals();
      const leaf = group(mesh(geo, paper(k, { side: THREE.DoubleSide })));
      leaf.add(tube([[0, -0.52, 0.02], [0, -0.34, 0.02], [0.01, 0.02, 0.014], [0, 0.36, 0.036]], 0.014, matte('bark'), 8, 4));
      for (const s of [-1, 1]) leaf.add(tube([[0, -0.1, 0.02], [s * 0.2, 0.05, 0.03]], 0.008, matte('bark'), 3, 3));
      leaf.rotation.set(-Math.PI / 2 + Math.sin(i * 2.1) * 0.22, 0, a); leaf.rotateY(Math.cos(i * 1.7) * 0.22); leaf.position.set(x, y, z); g.add(leaf);
    });
  } else if (kind === 'flowers') {
    const stemMat = matte('frond');
    const heads = [[0.62, 0.34, -0.32, 'lilac'], [0.8, 0.18, 0.06, 'sunflower'], [0.56, 0.2, 0.42, 'lilac'], [0.3, 0.52, 0.04, 'sunflower']];
    heads.forEach(([x, y, z, k], i) => {
      // each stem rises, then droops over to its head
      g.add(tube([[-0.85, 0.05, (i - 1.5) * 0.05], [-0.3, 0.2 + y * 0.35, z * 0.4], [x - 0.28, y + 0.28, z * 0.9], [x, y + 0.1, z]], 0.024, stemMat, 16, 5));
      const head = group(ball(0.075, matte(k === 'sunflower' ? 'amber' : 'sunflower'), 0, 0, 0, 8, 6));
      for (let p = 0; p < 7; p++) {
        const a = p / 7 * Math.PI * 2;
        const petal = ball(0.09, paper(k), Math.cos(a) * 0.13, -0.05 - (p % 3) * 0.02, Math.sin(a) * 0.13, 6, 4);
        petal.scale.set(1.35, 0.28, 0.75); petal.rotation.set(0, -a, -0.45); head.add(petal);
      }
      head.position.set(x, y, z); head.rotation.set(z * 0.6, 0, -0.75); g.add(head);
    });
    for (const [x, z, a] of [[-0.35, 0.15, 0.5], [-0.15, -0.18, -0.6], [0.1, 0.2, 0.9]]) { const blade = ball(0.14, stemMat, x, 0.16, z, 7, 4); blade.scale.set(1.5, 0.14, 0.55); blade.rotation.set(0.2, a, -0.2); g.add(blade); }
    g.add(ball(0.07, paper('lilac'), 0.95, 0.03, 0.5, 6, 4));
  } else if (kind === 'pumpkin') {
    const geo = new THREE.SphereGeometry(0.62, 30, 8);
    deform(geo, v => {
      const a = Math.atan2(v.x, v.z), k = 0.9 + 0.12 * Math.pow(Math.abs(Math.sin(a * 5)), 0.5);
      v.x *= k; v.z *= k; v.y *= 0.76;
      v.y -= 0.07 * Math.exp(-(v.x * v.x + v.z * v.z) * 9) * Math.sign(v.y);
      // an old one slumps to one side
      if (v.x > 0 && v.y > 0) v.y *= 1 - 0.3 * (v.x / 0.65);
    });
    smoothNormals(geo);
    g.add(at(mesh(geo, M.phys(col('tangerine'), { roughness: 0.6, clearcoat: 0.2 })), 0, 0.46, 0));
    g.add(tube([[0, 0.8, 0], [0.01, 0.98, 0], [0.12, 1.07, 0.02]], 0.07, paper('kraft'), 10, 7));
    for (const [x, y, z] of [[0.3, 0.55, 0.52], [0.43, 0.42, 0.46], [-0.4, 0.3, 0.45]]) { const spot = ball(0.05, matte('bark'), x, y, z, 8, 6); spot.scale.z = 0.4; spot.lookAt(x * 3, y, z * 3); g.add(spot); }
  } else {
    // papery onion skins: thin cupped shards
    const skins = [[-0.34, 0.16, 0.05, 0.38, 0.2, 'onion'], [0.3, 0.14, 0.2, 0.34, 2.1, 'husk'], [0.1, 0.22, -0.3, 0.4, 4.0, 'onion'], [-0.05, 0.4, 0.06, 0.32, 5.2, 'kraft'], [0.42, 0.1, -0.2, 0.28, 1.1, 'onion'], [-0.36, 0.1, -0.3, 0.26, 3.1, 'husk']];
    skins.forEach(([x, y, z, rad, a, k], i) => {
      const geo = new THREE.SphereGeometry(rad, 12, 6, 0, Math.PI * 0.85, Math.PI * 0.26, Math.PI * 0.5);
      deform(geo, v => { v.multiplyScalar(1 + 0.05 * Math.sin(v.y * 31 + v.x * 17)); });
      geo.computeVertexNormals();
      const skinTex = printed('onion-' + k, 128, 128, (cx, w, h) => {
        fill(cx, k, 0, 0, w, h);
        cx.strokeStyle = 'rgba(255,240,205,.75)'; cx.lineWidth = 3;
        for (let n = 6; n < w; n += 13) { cx.beginPath(); cx.moveTo(n, 0); cx.quadraticCurveTo(n + 8, h / 2, n, h); cx.stroke(); }
      }, { roughness: 0.42, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
      const s = mesh(geo, skinTex); s.position.set(x, y, z); s.rotation.set((i % 2 ? 1 : -1) * 1.25, a, 0.4 * Math.sin(a)); g.add(s);
    });
    g.add(tube([[-0.1, 0.5, 0.05], [0.02, 0.62, 0.02], [0.16, 0.66, -0.04]], 0.02, matte('husk'), 8, 4));
  }
  return ground(g);
}

// ---------------------------------------------------------------- electronics

function device({ kind, body = 'charcoal' }) {
  const g = group();
  if (kind === 'laptop') {
    const alu = metal('alu', { metalness: 0.7, roughness: 0.38 }), dark = matte(body, { roughness: 0.5 });
    g.add(box(1.5, 0.09, 1.02, alu, 0, 0.045, 0, 0.035));
    const keys = printed('keys', 512, 320, (x, w, h) => {
      fill(x, '#aeb6bd', 0, 0, w, h);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) pill(x, 'charcoal', 20 + i * 40, 16 + j * 42, 32, 33, 6);
      pill(x, 'charcoal', 130, 186, 252, 30, 6); pill(x, '#dde2e6', 176, 232, 160, 76, 10);
    }, { metalness: 0.3, roughness: 0.45 });
    g.add(at(mesh(new THREE.PlaneGeometry(1.36, 0.88).rotateX(-Math.PI / 2), keys, false), 0, 0.092, 0.02));
    const lid = group(box(1.5, 0.96, 0.05, alu, 0, 0.48, 0, 0.022), box(1.4, 0.86, 0.016, dark, 0, 0.49, 0.026, 0.007));
    const screen = printed('laptop-screen', 384, 240, (x, w, h) => {
      fill(x, 'charcoal', 0, 0, w, h);
      x.strokeStyle = 'rgba(255,246,229,.5)'; x.lineWidth = 3; x.lineCap = 'round';
      for (const [a, b, c, d] of [[300, 12, 232, 96], [232, 96, 262, 150], [232, 96, 168, 122], [262, 150, 236, 214]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
      x.fillStyle = 'rgba(255,255,255,.1)'; x.beginPath(); x.moveTo(20, h); x.lineTo(130, 0); x.lineTo(190, 0); x.lineTo(80, h); x.fill();
    }, { roughness: 0.2 });
    lid.add(at(mesh(new THREE.PlaneGeometry(1.32, 0.78), screen, false), 0, 0.5, 0.036));
    lid.position.set(0, 0.08, -0.48); lid.rotation.x = -0.175; g.add(lid);
    g.add(at(mesh(cyl(0.032, 0.032, 1.3, 10).rotateZ(Math.PI / 2), dark), 0, 0.085, -0.49));
  } else if (kind === 'tablet') {
    const shell = M.phys(col(body), { roughness: 0.32, metalness: 0.3, clearcoat: 0.6 });
    const slate = group(box(1.42, 1.06, 0.08, shell, 0, 0, 0, 0.038, 2), box(1.34, 0.98, 0.02, gloss('cream'), 0, 0, 0.04, 0.008));
    const screen = printed('tablet-screen', 448, 320, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, col('lilac')); gr.addColorStop(1, col('berry'));
      fill(x, gr, 0, 0, w, h);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) pill(x, ['sunflower', 'cream', 'tangerine', 'charcoal'][(i + j * 2) % 4], 34 + i * 80, 40 + j * 78, 58, 58, 15);
      pill(x, 'rgba(255,246,229,.55)', 90, h - 62, w - 180, 38, 19);
    }, { roughness: 0.18 });
    slate.add(at(mesh(new THREE.PlaneGeometry(1.18, 0.84), screen, false), 0, 0, 0.052));
    slate.add(ball(0.018, matte('charcoal'), 0, 0.455, 0.052, 8, 6));
    slate.rotation.x = -0.3; slate.position.y = 0.52; g.add(slate);
    const stand = box(0.62, 0.9, 0.05, shell, 0, 0.4, -0.36, 0.022); stand.rotation.x = 0.46; g.add(stand);
  } else if (kind === 'buds') {
    const white = M.phys(col(body), { roughness: 0.3, clearcoat: 0.8 });
    const bud = (x, z, a) => {
      const b = group(ball(0.155, white, 0, 0, 0, 14, 10));
      const stem = mesh(cyl(0.055, 0.048, 0.38, 10).rotateZ(Math.PI / 2), white); stem.position.set(-0.24, -0.02, 0); b.add(stem);
      const mouth = ball(0.09, matte('charcoal'), 0.1, 0.075, 0.05, 10, 7); mouth.scale.set(1, 0.75, 1); b.add(mouth);
      b.position.set(x, 0.16, z); b.rotation.y = a; return b;
    };
    g.add(bud(0.58, -0.34, -0.5), bud(0.66, 0.34, 0.4));
    g.add(tube([[0.2, 0.14, -0.52], [-0.1, 0.05, -0.3], [-0.12, 0.05, -0.02], [0.16, 0.05, 0.1], [0.2, 0.14, 0.18]], 0.022, white, 30, 5));
    g.add(tube([[0.28, 0.14, 0.17], [0.16, 0.05, 0.14], [-0.14, 0.05, 0.06], [-0.46, 0.07, 0.34], [-0.76, 0.05, 0.12], [-0.6, 0.09, -0.26], [-0.28, 0.12, -0.16], [-0.3, 0.05, 0.2], [-0.56, 0.05, 0.54], [-0.2, 0.06, 0.66], [0.18, 0.07, 0.56]], 0.022, white, 90, 5));
    g.add(at(mesh(cyl(0.07, 0.07, 0.24, 10).rotateZ(Math.PI / 2), white), 0.3, 0.07, 0.56));
    g.add(at(mesh(cyl(0.03, 0.03, 0.2, 8).rotateZ(Math.PI / 2), metal('brass')), 0.5, 0.07, 0.56));
    g.add(at(mesh(cyl(0.032, 0.032, 0.025, 8).rotateZ(Math.PI / 2), matte('charcoal')), 0.52, 0.07, 0.56));
  } else if (kind === 'cable') {
    const cord = M.phys(col(body), { roughness: 0.4, clearcoat: 0.5 });
    const pts = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 2 * 3.25, rad = 0.52 + 0.05 * Math.sin(a * 1.31); pts.push([Math.cos(a) * rad, 0.06 + t * 0.16 + 0.015 * Math.sin(a * 2.7), Math.sin(a) * rad * 0.82]); }
    g.add(tube(pts, 0.036, cord, 120, 5));
    // a tie round the coil
    const tie = torus(0.13, 0.035, matte('lilac'), 16, 5); tie.position.set(-0.5, 0.14, 0); tie.scale.set(1, 0.9, 1); g.add(tie);
    const plug = (x, y, z, a, wide) => {
      const p = group(box(0.34, 0.14, wide, matte('charcoal'), 0, 0, 0, 0.045, 2), box(0.2, 0.07, wide * 0.62, metal('steel'), 0.25, 0, 0, 0.022), box(0.1, 0.08, 0.09, cord, -0.21, 0, 0, 0.03));
      p.position.set(x, y, z); p.rotation.y = a; return p;
    };
    const first = pts[0], last = pts[60];
    g.add(tube([first, [0.72, 0.08, 0.16], [0.8, 0.08, 0.42]], 0.036, cord, 16, 5));
    g.add(plug(0.82, 0.09, 0.62, -Math.PI / 2 + 0.18, 0.22));
    g.add(tube([last, [last[0] - 0.02, 0.22, last[2] + 0.28], [-0.1, 0.1, 0.62]], 0.036, cord, 16, 5));
    g.add(plug(-0.3, 0.09, 0.68, Math.PI + 0.16, 0.15));
  } else if (kind === 'bank') {
    const shell = M.phys(col(body), { roughness: 0.34, clearcoat: 0.7 });
    g.add(box(0.74, 0.3, 1.36, shell, 0, 0.15, 0, 0.13, 3));
    g.add(box(0.5, 0.17, 0.03, gloss('cream'), 0, 0.15, 0.68, 0.012));
    for (const [x, w] of [[-0.13, 0.15], [0.11, 0.11]]) g.add(box(w, 0.065, 0.03, matte('charcoal'), x, 0.15, 0.692, 0.012));
    for (let i = 0; i < 4; i++) g.add(ball(0.032, M.std(col(i < 3 ? 'sunflower' : 'cream'), { emissive: i < 3 ? 0x7a5a00 : 0 }), -0.13 + i * 0.087, 0.305, 0.44, 8, 5));
    const bolt = slab([[0.05, 0.2], [-0.1, -0.02], [-0.01, -0.02], [-0.06, -0.22], [0.11, 0.04], [0.01, 0.04]], 0.012, gloss('cream'));
    bolt.rotation.x = -Math.PI / 2; bolt.position.set(0, 0.304, -0.14); g.add(bolt);
    g.add(tube([[0.12, 0.15, 0.72], [0.14, 0.12, 0.9], [0.4, 0.04, 0.86], [0.54, 0.04, 0.56]], 0.028, matte('charcoal'), 18, 5));
    g.rotation.y = -0.35;
  } else {
    // a disposable vape: a slim bright stick with a flat mouthpiece
    const shell = M.phys(col(body), { roughness: 0.24, clearcoat: 0.9 });
    g.add(box(0.36, 1.28, 0.22, shell, 0, 0.64, 0, 0.11, 3));
    const tip = mesh(softBox(0.26, 0.32, 0.13, 0.055, 6, 6, 4, v => { v.x *= 1 - 0.3 * smooth(v.y, -0.1, 0.16); v.z *= 1 - 0.3 * smooth(v.y, -0.1, 0.16); }), gloss('tangerine'));
    tip.position.y = 1.42; g.add(tip);
    g.add(box(0.375, 0.07, 0.232, metal('steel'), 0, 1.24, 0, 0.02));
    g.add(box(0.12, 0.42, 0.016, gloss('cream'), 0, 0.66, 0.112, 0.007));
    g.add(ball(0.035, M.std(col('sunflower'), { emissive: 0x6a4d00 }), 0, 0.14, 0.108, 8, 6));
    g.rotation.z = -0.62;
    return ground(group(g));
  }
  return ground(g);
}

// ---------------------------------------------------------------- batteries and bulbs

function battery({ kind }) {
  const g = group();
  if (kind === '9v') {
    const body = printed('9v', 384, 512, (x, w, h) => {
      fill(x, 'charcoal', 0, 0, w, h);
      fill(x, 'sunflower', 0, h * 0.28, w, h * 0.36);
      word(x, '9V', w / 2, h * 0.46, 180, 'charcoal', 320);
      fill(x, 'tangerine', 0, h * 0.7, w, 26);
    }, { roughness: 0.35, metalness: 0.2 });
    g.add(at(mesh(rbox(0.72, 1.02, 0.44, 0.06, 2), body), 0, 0.51, 0));
    const steel = metal('steel', { roughness: 0.28 });
    g.add(box(0.66, 0.05, 0.38, steel, 0, 1.03, 0, 0.018));
    g.add(at(mesh(cyl(0.1, 0.1, 0.16, 16), steel), -0.17, 1.13, 0));
    g.add(at(mesh(cyl(0.065, 0.065, 0.05, 14), steel), -0.17, 1.22, 0));
    g.add(at(mesh(cyl(0.145, 0.155, 0.13, 6, true), M.metal(col('steel'), { side: THREE.DoubleSide })), 0.17, 1.11, 0));
    const lip = torus(0.12, 0.022, steel, 6, 5); lip.rotation.x = Math.PI / 2; lip.position.set(0.17, 1.17, 0); g.add(lip);
  } else {
    const steel = metal('steel', { roughness: 0.25 });
    g.add(mesh(lathe([[0, 0], [0.47, 0], [0.52, 0.035], [0.52, 0.13], [0.49, 0.16], [0.44, 0.165], [0.43, 0.2], [0.39, 0.225], [0, 0.23]], 40), steel));
    const face = printed('coin', 256, 256, (x, w, h) => {
      fill(x, '#d6dde3', 0, 0, w, h);
      x.strokeStyle = 'rgba(255,255,255,.8)'; for (let i = 24; i < 128; i += 9) { x.lineWidth = 2; x.beginPath(); x.arc(w / 2, h / 2, i, 0, 7); x.stroke(); }
      word(x, '3V', w / 2, h * 0.64, 88, 'charcoal', 180);
      x.fillStyle = col('charcoal'); x.fillRect(w / 2 - 30, 64, 60, 13); x.fillRect(w / 2 - 6.5, 40.5, 13, 60);
    }, { metalness: 0.7, roughness: 0.32 });
    g.add(at(mesh(new THREE.CircleGeometry(0.39, 36).rotateX(-Math.PI / 2), face, false), 0, 0.232, 0));
  }
  return ground(g);
}

function bulb({ kind }) {
  const g = group();
  const brass = metal(kind === 'tube' ? 'alu' : 'brass', { roughness: 0.36 });
  if (kind === 'tube') {
    const len = 2.2;
    const glass = M.phys('#fbf7e8', { roughness: 0.14, clearcoat: 1, emissive: 0xfff3c4, emissiveIntensity: 0.12 });
    g.add(mesh(cyl(0.12, 0.12, len - 0.2, 18).rotateZ(Math.PI / 2), glass));
    for (const s of [-1, 1]) {
      g.add(at(mesh(cyl(0.135, 0.135, 0.13, 18).rotateZ(Math.PI / 2), brass), s * (len / 2 - 0.055), 0, 0));
      for (const z of [-0.045, 0.045]) g.add(at(mesh(cyl(0.02, 0.02, 0.1, 8).rotateZ(Math.PI / 2), metal('brass')), s * (len / 2 + 0.05), 0, z));
    }
    g.rotation.y = 0.28;
  } else {
    g.add(glassMesh(lathe([[0.17, 0.36], [0.19, 0.46], [0.28, 0.6], [0.42, 0.78], [0.47, 0.98], [0.43, 1.18], [0.31, 1.32], [0.15, 1.4], [0, 1.42]], 22), '#f3f1e6', { opacity: 0.22, edge: 0.9, inner: false }));
    g.add(mesh(lathe([[0, 0.01], [0.08, 0.02], [0.11, 0.07], [0.17, 0.09], [0.145, 0.13], [0.18, 0.17], [0.15, 0.21], [0.185, 0.25], [0.155, 0.29], [0.19, 0.33], [0.18, 0.38], [0, 0.38]], 20), brass));
    g.add(at(mesh(cyl(0.075, 0.08, 0.06, 14), matte('charcoal')), 0, 0.01, 0));
    const wire = metal('charcoal', { metalness: 0.5 });
    for (const s of [-1, 1]) g.add(tube([[s * 0.06, 0.36, 0], [s * 0.07, 0.62, 0], [s * 0.17, 0.92, 0]], 0.011, wire, 8, 4));
    const coil = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; coil.push([-0.17 + t * 0.34, 0.92 + 0.045 * Math.sin(t * Math.PI * 14), 0.045 * Math.cos(t * Math.PI * 14)]); }
    g.add(tube(coil, 0.012, M.std('#ffb347', { emissive: 0xff8a1f, emissiveIntensity: 0.5 }), 60, 3));
    g.add(at(mesh(cyl(0.035, 0.05, 0.3, 8), clearFilm({ opacity: 0.55 })), 0, 0.5, 0));
  }
  return ground(g);
}

// ---------------------------------------------------------------- straws, forks, brushes

function stick({ kind, color = 'cream' }) {
  const g = group();
  const mat = M.phys(col(color), { roughness: 0.32, clearcoat: 0.6 });
  if (kind === 'straw') {
    const stripes = printed('straw', 128, 256, (x, w, h) => {
      fill(x, color, 0, 0, w, h);
      x.strokeStyle = col('tangerine'); x.lineWidth = 26;
      for (let i = -3; i < 8; i++) { x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64 + 64); x.stroke(); }
    }, { roughness: 0.35 });
    const long = [[-1.0, 0, 0], [-0.3, 0, 0], [0.42, 0, 0]], short = [[0.62, 0.075, 0], [0.8, 0.2, 0], [1.02, 0.36, 0]];
    g.add(tube(long, 0.075, stripes, 20, 8), tube(short, 0.075, stripes, 12, 8));
    // the bendy neck
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, a = t * 0.62;
      const ring = torus(0.07, i % 2 ? 0.028 : 0.018, mat, 12, 4); ring.position.set(0.42 + t * 0.2, t * t * 0.075, 0); ring.rotation.set(0, Math.PI / 2, 0); ring.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), a); g.add(ring);
    }
    for (const [x, y, a] of [[-1.0, 0, 0], [1.02, 0.36, 0.62]]) { const hole = mesh(new THREE.CircleGeometry(0.052, 12), matte('charcoal'), false); hole.position.set(x + (x < 0 ? -0.004 : 0.004), y, 0); hole.rotation.set(0, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0); g.add(hole); }
    g.rotation.y = 0.12;
  } else if (kind === 'fork') {
    const outline = [[-0.9, -0.07], [-0.82, -0.12], [-0.5, -0.09], [0.1, -0.055], [0.36, -0.2], [0.55, -0.24], [0.96, -0.23], [0.96, -0.165], [0.62, -0.14], [0.62, -0.095], [0.98, -0.095], [0.98, -0.03], [0.62, -0.03], [0.62, 0.03], [0.98, 0.03], [0.98, 0.095], [0.62, 0.095], [0.62, 0.14], [0.96, 0.165], [0.96, 0.23], [0.55, 0.24], [0.36, 0.2], [0.1, 0.055], [-0.5, 0.09], [-0.82, 0.12], [-0.9, 0.07]];
    const geoFork = slab(outline, 0.045, mat, 0.014);
    deform(geoFork.geometry, v => { v.z += v.x > 0.2 ? 0.2 * (v.x - 0.2) ** 2 : 0.04 * (v.x + 0.2) ** 2; });
    geoFork.geometry.computeVertexNormals();
    geoFork.rotation.x = -Math.PI / 2; g.add(geoFork);
    g.add(box(0.8, 0.02, 0.035, M.phys(col('peach'), { roughness: 0.4 }), -0.36, 0.055, 0, 0.008));
  } else {
    const handle = M.phys(col(color), { roughness: 0.26, clearcoat: 0.9 });
    g.add(tube([[-1.0, 0.05, 0], [-0.5, 0.09, 0], [-0.05, 0.03, 0], [0.3, 0.03, 0], [0.55, 0.1, 0]], 0.078, handle, 28, 8));
    g.add(ball(0.078, handle, -1.0, 0.05, 0, 8, 6));
    g.add(box(0.5, 0.09, 0.2, handle, 0.76, 0.12, 0, 0.042, 2));
    const bristle = paper('cream'), worn = paper('peach');
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) {
      // splayed bristles: an old brush
      const b = mesh(cyl(0.02, 0.016, 0.22, 5), (i + j) % 4 ? bristle : worn);
      b.position.set(0.57 + i * 0.063, 0.27, (j - 1) * 0.06);
      b.rotation.set((j - 1) * 0.28 + 0.06 * Math.sin(i * 7), 0, -(i - 3) * 0.085); g.add(b);
    }
    g.add(box(0.36, 0.035, 0.07, gloss('sunflower'), -0.56, 0.168, 0, 0.016));
  }
  return ground(g);
}

// ---------------------------------------------------------------- one of a kind

function misc({ kind }) {
  const g = group();
  if (kind === 'toothpaste') {
    const mat = printed('mint', 512, 256, (x, w, h) => {
      fill(x, 'cream', 0, 0, w, h);
      // u runs round the tube, v along it
      for (const cx of [w * 0.25, w * 0.75]) {
        x.save(); x.translate(cx, h / 2); x.rotate(-Math.PI / 2);
        pill(x, 'lilac', -118, -78, 236, 156, 40); word(x, 'MINT', 0, 2, 82, 'cream', 210); x.restore();
      }
      fill(x, 'berry', 0, 20, w, 14); fill(x, 'tangerine', 0, h - 30, w, 8);
    }, { roughness: 0.28, metalness: 0.25 });
    const geo = new THREE.CylinderGeometry(0.28, 0.28, 1.4, 20, 14, true);
    deform(geo, v => {
      const t = (v.y + 0.7) / 1.4;                       // 0 at the crimp, 1 at the cap
      v.z *= 0.05 + 0.95 * smooth(t, 0.02, 0.8);
      v.x *= 1.34 - 0.34 * smooth(t, 0.1, 0.9);
      // squeezed in the middle
      v.z *= 1 - 0.34 * Math.exp(-(((t - 0.45) / 0.13) ** 2));
    });
    geo.computeVertexNormals();
    const body = mesh(geo, mat); body.rotation.z = -Math.PI / 2; g.add(body);
    const cream = gloss('cream');
    g.add(box(0.12, 0.05, 0.76, metal('alu'), -0.74, 0, 0, 0.018));
    for (let i = 0; i < 9; i++) g.add(box(0.11, 0.066, 0.028, metal('steel'), -0.74, 0, -0.32 + i * 0.08, 0.01));
    g.add(at(mesh(lathe([[0.28, 0], [0.2, 0.09], [0.11, 0.12], [0.11, 0.2], [0, 0.2]], 18).rotateZ(-Math.PI / 2), cream), 0.7, 0, 0));
    g.add(at(mesh(cyl(0.18, 0.2, 0.24, 18).rotateZ(Math.PI / 2), gloss('lilac')), 1.0, 0, 0));
    g.rotation.y = 0.18;
  } else if (kind === 'diaper') {
    const soft = paper('white', { bumpScale: 0.3 });
    const waist = v => {
      const ez = v.z / 0.62;
      v.x *= 0.62 + 0.38 * Math.pow(Math.abs(ez), 1.6);                 // pinched at the middle
      v.y += 0.26 * Math.pow(Math.abs(ez), 2) + (v.y > 0 ? 0.1 * Math.pow(Math.min(1, Math.abs(v.x) / 0.5), 4) : 0);
    };
    g.add(mesh(softBox(1.1, 0.2, 1.24, 0.09, 14, 3, 18, waist), soft));
    g.add(mesh(softBox(0.52, 0.09, 1.0, 0.04, 8, 2, 14, v => { v.y += 0.12 + 0.24 * Math.pow(Math.abs(v.z / 0.62), 2); }), paper('cream')));
    for (const s of [-1, 1]) {
      const tab = box(0.3, 0.07, 0.2, gloss('sunflower'), s * 0.62, 0.3, -0.46, 0.028);
      tab.rotation.z = s * 0.2; g.add(tab);
      g.add(box(0.1, 0.075, 0.16, gloss('tangerine'), s * 0.76, 0.33, -0.46, 0.02));
      // gathered elastic along each leg
      g.add(tube([[s * 0.37, 0.19, -0.34], [s * 0.31, 0.15, 0], [s * 0.37, 0.19, 0.34]], 0.032, M.std(col('lilac'), { roughness: 0.7 }), 18, 5));
    }
    g.add(box(0.8, 0.05, 0.14, M.std(col('lilac'), { roughness: 0.7 }), 0, 0.36, 0.55, 0.02));
  } else if (kind === 'shards') {
    const glass = M.phys('#a8dbe6', { roughness: 0.04, transparent: true, opacity: 0.62, side: THREE.DoubleSide, clearcoat: 1, envMapIntensity: 2.4, depthWrite: false });
    const edge = M.std('#e8fbff', { roughness: 0.1, metalness: 0.65 });
    // the bottom of a tumbler, broken off in a jagged line
    const jag = u => 0.26 + 0.34 * hash(Math.round(u * 11) % 11 * 3.7) + (u > 0.55 && u < 0.8 ? 0.16 : 0);
    const wall = (u, v) => { const a = u * Math.PI * 2, rr = 0.34 + 0.07 * v * jag(u); return [Math.sin(a) * rr - 0.2, v * jag(u) + 0.04, Math.cos(a) * rr]; };
    g.add(surface(22, 3, wall, glass));
    const rim = []; for (let i = 0; i < 22; i++) rim.push(wall(i / 22, 1));
    for (let i = 0; i < 22; i++) g.add(tube([rim[i], rim[(i + 1) % 22]], 0.014, edge, 1, 4));
    g.add(at(mesh(cyl(0.34, 0.34, 0.07, 22), glass), -0.2, 0.035, 0));
    const base = torus(0.34, 0.018, edge, 24, 4); base.rotation.x = Math.PI / 2; base.position.set(-0.2, 0.03, 0); g.add(base);
    const shards = [
      [[[0, 0], [0.42, 0.1], [0.14, 0.34]], 0.3, 0.38, 0.3], [[[0, 0], [0.34, -0.06], [0.26, 0.24], [0.06, 0.18]], 0.36, -0.28, 1.4],
      [[[0, 0], [0.22, 0.04], [0.04, 0.4]], 0.72, 0.12, -0.5], [[[0, 0], [0.24, 0.02], [0.14, 0.18]], -0.3, 0.55, 2.2], [[[0, 0], [0.18, -0.02], [0.08, 0.2]], 0.2, 0.62, 4]
    ];
    shards.forEach(([outline, x, z, a], i) => {
      const piece = group(slab(outline, 0.035, glass));
      for (let k = 0; k < outline.length; k++) piece.add(tube([[...outline[k], 0.02], [...outline[(k + 1) % outline.length], 0.02]], 0.011, edge, 1, 4));
      piece.rotation.set(-Math.PI / 2 + (i % 2 ? 0.22 : -0.1), 0, a); piece.position.set(x, 0.07, z); g.add(piece);
    });
  } else if (kind === 'gum') {
    const scrap = surface(8, 8, (u, v) => [(u - 0.5) * 1.3 + 0.04 * Math.sin(v * 9), 0.01 + 0.05 * Math.pow((u - 0.5) * 2, 4) + 0.02 * Math.sin(u * 11 + v * 7), (0.5 - v) * 1.0 + 0.03 * Math.sin(u * 13)], paper('kraft', { side: THREE.DoubleSide }));
    scrap.rotation.y = 0.35; g.add(scrap);
    const blob = new THREE.IcosahedronGeometry(0.31, 3);
    deform(blob, v => { v.multiplyScalar(1 + 0.2 * Math.sin(v.x * 17 + 1) * Math.sin(v.y * 13) * Math.sin(v.z * 15 + 2) + 0.12 * Math.sin(v.x * 8) * Math.sin(v.z * 9)); v.y *= 0.62; v.x *= 1.18; });
    smoothNormals(blob);
    const pink = M.phys(col('pink'), { roughness: 0.35, clearcoat: 0.7 });
    g.add(at(mesh(blob, pink), 0, 0.2, 0));
    // tooth marks and a stretched string
    for (const [x, z] of [[-0.12, 0.05], [0.03, 0.09], [0.17, 0.03]]) { const dent = torus(0.05, 0.012, M.phys('#c96a95', { roughness: 0.5 }), 10, 4, Math.PI); dent.rotation.x = -Math.PI / 2; dent.position.set(x, 0.39, z); g.add(dent); }
    g.add(tube([[0.3, 0.19, 0.02], [0.43, 0.12, 0.1], [0.54, 0.035, 0.06]], 0.028, pink, 12, 5));
  } else if (kind === 'sponge') {
    const foam = printed('sponge', 256, 256, (x, w, h) => {
      fill(x, 'sunflower', 0, 0, w, h);
      const r = rng(61);
      for (let i = 0; i < 90; i++) { const px = r() * w, py = r() * h, rr = 3 + r() * 9; x.fillStyle = 'rgba(150,100,20,.55)'; x.beginPath(); x.ellipse(px, py, rr, rr * 0.75, r() * 3, 0, 7); x.fill(); x.fillStyle = 'rgba(255,236,170,.8)'; x.beginPath(); x.ellipse(px, py + 2, rr * 0.7, rr * 0.4, 0, 0, 7); x.fill(); }
    }, { roughness: 0.95 });
    g.add(at(mesh(softBox(1.2, 0.42, 0.76, 0.12, 14, 5, 10, v => { v.x *= 1 - 0.11 * Math.max(0, 1 - Math.abs(v.x) * 2.6) * 0; v.z *= 1 - 0.16 * Math.exp(-((v.x / 0.25) ** 2)); v.y += 0.02 * Math.sin(v.x * 8) * Math.sin(v.z * 11); }), foam), 0, 0.21, 0));
    const scrub = M.std(col('charcoal'), { roughness: 1, bumpMap: M.paper('#fff').bumpMap, bumpScale: 6 });
    g.add(mesh(softBox(1.18, 0.17, 0.75, 0.06, 14, 2, 10, v => { v.z *= 1 - 0.16 * Math.exp(-((v.x / 0.25) ** 2)); v.y += 0.012 * Math.sin(v.x * 27) * Math.sin(v.z * 23); }), scrub));
    g.children[1].position.y = 0.47;
  } else {
    // a tangle of holiday lights
    const wire = matte('charcoal', { roughness: 0.6 });
    const pts = [];
    for (let i = 0; i <= 46; i++) {
      const t = i / 46, a = t * Math.PI * 2 * 2.6;
      const rad = 0.55 + 0.16 * Math.sin(a * 1.7);
      pts.push([Math.cos(a) * rad + 0.14 * Math.sin(a * 0.43), 0.18 + 0.2 * Math.abs(Math.sin(a * 0.9)) + t * 0.12, Math.sin(a) * rad * 0.72]);
    }
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
    g.add(mesh(new THREE.TubeGeometry(curve, 90, 0.024, 4), wire));
    const colours = ['berry', 'sunflower', 'lilac', 'tangerine', 'cream'];
    const mats = colours.map(k => M.phys(col(k), { roughness: 0.15, clearcoat: 1, emissive: new THREE.Color(col(k)), emissiveIntensity: 0.28 }));
    const glassGeo = new THREE.SphereGeometry(0.075, 6, 5).scale(1, 1.75, 1);
    for (let i = 0; i < 15; i++) {
      const q = curve.getPoint((i + 0.4) / 15.2), a = i * 2.4;
      const holder = group(at(mesh(cyl(0.04, 0.04, 0.08, 6), wire), 0, 0.04, 0), at(mesh(glassGeo, mats[i % 5]), 0, 0.2, 0));
      holder.position.copy(q); holder.rotation.set(Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15); g.add(holder);
    }
    g.add(tube([pts[0], [0.86, 0.1, -0.2], [0.98, 0.1, -0.45]], 0.024, wire, 10, 4));
    g.add(box(0.14, 0.14, 0.24, wire, 0.99, 0.1, -0.55, 0.04));
    for (const x of [-0.035, 0.035]) g.add(box(0.02, 0.07, 0.13, metal('brass'), 0.99 + x, 0.1, -0.72, 0.006));
  }
  return ground(g);
}

export const KIT = { can, bottle, jar, sheet, cardBox, rollTube, film, pouch, cup, food, device, battery, bulb, stick, misc };

// id: [archetype, options, display pose]
export const RECIPES = {
  // recycle
  sodaBottle: ['bottle', { shape: 'soda', tint: 'clear', cap: 'tangerine', label: { band: 'berry', word: 'POP' } }, { size: 1.02 }],
  milkJug: ['bottle', { shape: 'milk', tint: 'cream', cap: 'sunflower' }, { size: 1.0 }],
  detergentJug: ['bottle', { shape: 'detergent', tint: 'tangerine', cap: 'charcoal', label: { bg: 'cream', word: 'SUDS' } }, { size: 1.04, yaw: -0.3 }],
  shampooBottle: ['bottle', { shape: 'squeeze', tint: 'lilac', cap: 'cream', label: { word: 'SILK' } }, { yaw: -0.25 }],
  wineBottle: ['bottle', { shape: 'wine', tint: 'amber', label: { bg: 'cream', word: 'CASA' } }, { yaw: 0 }],
  sauceJar: ['jar', { tint: 'clear', lid: 'sunflower', label: { bg: 'tangerine', word: 'ROSSO' } }, { size: 0.96, yaw: 0 }],
  newspaper: ['sheet', { key: 'news', w: 1.3, d: 1.5, print: 'columns', fold: true, word: 'THE DAILY' }, { tilt: 0.62, size: 1.14, yaw: 0.14 }],
  magazine: ['sheet', { key: 'mag', w: 1.0, d: 1.32, print: 'photo', color: 'berry', thick: 0.07, word: 'GLOW' }, { tilt: 0.64, size: 1.1, yaw: 0.2 }],
  officePaper: ['sheet', { key: 'office', w: 1.0, d: 1.34, print: 'lines', curl: 0.8 }, { tilt: 0.62, size: 1.1, yaw: -0.2 }],
  windowEnvelope: ['sheet', { key: 'envelope', w: 1.5, d: 0.92, print: 'window', thick: 0.035 }, { tilt: 0.66, size: 1.14, yaw: 0.12 }],
  paperBag: ['cardBox', { style: 'bag' }, { yaw: -0.6 }],
  shoeBox: ['cardBox', { style: 'shoe' }, { size: 1.1, yaw: -0.38, tilt: 0.14 }],
  tpTube: ['rollTube', { r: 0.28, h: 0.78 }, { size: 0.9, yaw: 0.1 }],
  coffeeCan: ['can', { metal: 'steel', r: 0.46, h: 0.92, label: { bg: 'charcoal', band: 'sunflower', word: 'BEANS' } }, { yaw: -0.12 }],
  // compost
  orangePeel: ['food', { kind: 'peel' }, { tilt: 0.2, size: 1.1 }],
  eggshells: ['food', { kind: 'shells' }, { tilt: 0.18, size: 1.1 }],
  breadCrust: ['food', { kind: 'crust' }, { tilt: 0.42, size: 1.05, yaw: -0.2 }],
  cornCob: ['food', { kind: 'cob' }, { tilt: 0.24, size: 1.18, yaw: 0.2 }],
  melonRind: ['food', { kind: 'rind' }, { size: 1.12, yaw: -0.3 }],
  avocadoPit: ['food', { kind: 'pit' }, { tilt: 0.24, size: 1.1, yaw: 0 }],
  carrotTops: ['food', { kind: 'tops' }, { tilt: 0.4, size: 1.18, yaw: 0.16 }],
  potatoPeels: ['food', { kind: 'peels' }, { tilt: 0.42, size: 1.1 }],
  paperTowel: ['sheet', { key: 'towel', w: 1.2, d: 1.2, print: 'plain', color: 'white', crumple: 0.8, stain: true }, { tilt: 0.45, size: 1.06 }],
  coffeeFilter: ['cup', { kind: 'filter' }, { tilt: 0.34, size: 1.0 }],
  leaves: ['food', { kind: 'leaves' }, { tilt: 0.55, size: 1.14 }],
  cutFlowers: ['food', { kind: 'flowers' }, { tilt: 0.42, size: 1.2, yaw: 0.14 }],
  pumpkin: ['food', { kind: 'pumpkin' }, { size: 1.0, yaw: 0.2 }],
  onionSkins: ['food', { kind: 'skins' }, { tilt: 0.38, size: 1.08 }],
  // trash
  candyWrapper: ['pouch', { kind: 'twist', color: 'berry', word: 'CHEWY' }, { tilt: 0.24, size: 1.12, yaw: 0.14 }],
  straw: ['stick', { kind: 'straw', color: 'cream' }, { tilt: 0.5, size: 1.2, yaw: 0.2 }],
  plasticFork: ['stick', { kind: 'fork', color: 'cream' }, { tilt: 0.72, size: 1.14, yaw: 0.34 }],
  toothpasteTube: ['misc', { kind: 'toothpaste' }, { tilt: 0.28, size: 1.14, yaw: 0.14 }],
  toothbrush: ['stick', { kind: 'brush', color: 'lilac' }, { tilt: 0.3, size: 1.18, yaw: 0.26 }],
  diaper: ['misc', { kind: 'diaper' }, { tilt: 0.55, size: 1.05, yaw: -0.3 }],
  brokenGlass: ['misc', { kind: 'shards' }, { tilt: 0.4, size: 1.08, yaw: -0.2 }],
  ceramicMug: ['cup', { kind: 'mug' }, { size: 0.98, yaw: -0.3, thumbEl: 0.55 }],
  receipt: ['sheet', { key: 'receipt', w: 0.62, d: 1.7, print: 'receiptLines', curl: 0.7 }, { tilt: 0.72, size: 1.16, yaw: 0.3 }],
  coffeePod: ['cup', { kind: 'pod' }, { size: 0.86, tilt: 0.34, thumbEl: 0.72 }],
  clingWrap: ['film', { kind: 'wrap' }, { size: 1.06, yaw: -0.2 }],
  juicePouch: ['pouch', { kind: 'drink', color: 'tangerine', word: 'SIP' }, { size: 1.04, yaw: -0.3 }],
  gum: ['misc', { kind: 'gum' }, { tilt: 0.34, size: 0.96 }],
  sponge: ['misc', { kind: 'sponge' }, { tilt: 0.3, size: 1.02 }],
  incandescent: ['bulb', { kind: 'globe' }, { size: 0.98, yaw: 0 }],
  // drop-off
  battery9v: ['battery', { kind: '9v' }, { size: 0.94, yaw: -0.42 }],
  coinBattery: ['battery', { kind: 'coin' }, { tilt: 0.66, size: 0.88, yaw: 0 }],
  powerBank: ['device', { kind: 'bank', body: 'lilac' }, { tilt: 0.42, size: 1.04 }],
  laptop: ['device', { kind: 'laptop', body: 'charcoal' }, { size: 1.12, yaw: -0.5, tilt: 0.12 }],
  tablet: ['device', { kind: 'tablet', body: 'charcoal' }, { size: 1.08, yaw: -0.4 }],
  earbuds: ['device', { kind: 'buds', body: 'cream' }, { tilt: 0.56, size: 1.14, yaw: 0 }],
  chargerCable: ['device', { kind: 'cable', body: 'cream' }, { tilt: 0.56, size: 1.14, yaw: 0 }],
  vape: ['device', { kind: 'vape', body: 'berry' }, { size: 1.04, yaw: -0.2 }],
  breadBag: ['film', { kind: 'sack' }, { tilt: 0.22, size: 1.2, yaw: 0.14 }],
  zipBag: ['film', { kind: 'zip' }, { size: 1.04, yaw: -0.3, tilt: 0.2 }],
  airPillows: ['film', { kind: 'pillows' }, { tilt: 0.42, size: 1.18, yaw: 0.18 }],
  mailer: ['film', { kind: 'mailer' }, { tilt: 0.62, size: 1.14, yaw: 0.16 }],
  fluorescentTube: ['bulb', { kind: 'tube' }, { tilt: 0.3, size: 1.34, yaw: 0.1 }],
  stringLights: ['misc', { kind: 'lights' }, { tilt: 0.5, size: 1.2, yaw: -0.1 }],
  motorOil: ['bottle', { shape: 'oil', tint: 'sunflower', cap: 'charcoal' }, { size: 1.06, yaw: -0.34 }]
};
