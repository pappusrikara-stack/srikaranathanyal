// The Sorting Yard rig, shared by the hero and the game stage so they look like one world:
// renderer, lights, sky, clouds, contact shadows, canvas textures and the material factory.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COLORS = {
  canvas: 0xeef2ea, ink: 0x13261f,
  recycle: 0x1f5eff, compost: 0x2e9a4f, trash: 0x5b636b, dropoff: 0xe2463a,
  machine: 0xffc83d, charcoal: 0x2b2f33, legs: 0xf1ead8
};

// Decorative colors for items. Bin colors are never used as item decoration.
export const ITEM = {
  sunflower: '#ffc83d', tangerine: '#ff8a3d', berry: '#c2368f', lilac: '#8f7cf0',
  cream: '#fff6e5', kraft: '#c9965f', charcoal: '#2b2f33'
};

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (p, e0, e1) => { const t = clamp((p - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
export const easeInOut = t => t * t * (3 - 2 * t);
export function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

// ---------------------------------------------------------------- renderer and light

export function makeRenderer(canvas, { alpha = false, maxDpr = 1.75, preserve = false } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance', preserveDrawingBuffer: preserve });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping;     // keeps the bin colors true
  r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;        // honors shadow.radius
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  return r;
}

export function addLightRig(renderer, scene, { shadowSize = 2048, frustum = 11 } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.46;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xd4eaff, 0xdcc9a8, 0.28);

  const key = new THREE.DirectionalLight(0xffeaca, 2.55);       // warm low sun, upper right front
  key.position.set(11, 13.5, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -frustum, right: frustum, top: frustum, bottom: -frustum, near: 1, far: 50 });
  key.shadow.radius = 3.5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025;

  const fill = new THREE.DirectionalLight(0xcfe3ff, 0.46);        // cool sky fill, left
  fill.position.set(-10, 6, 4);
  const rim = new THREE.DirectionalLight(0xffffff, 1.1);         // white rim from behind
  rim.position.set(-4, 8, -12);
  scene.add(hemi, key, key.target, fill, rim);
  return { hemi, key, fill, rim };
}

export function setShadowSize(light, size) {
  if (light.shadow.mapSize.x === size) return;
  light.shadow.mapSize.set(size, size);
  if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; }
}

// ---------------------------------------------------------------- sky and clouds

const SKY_STOPS = [
  [-1, '#eef2ea'], [-0.13, '#eef2ea'], [0.0, '#eaf2ee'], [0.16, '#cfe6f4'],
  [0.40, '#a4d0f3'], [0.62, '#8cc4f1'], [1, '#6fb2ec']
];

export function makeSkyDome() {
  const geo = new THREE.SphereGeometry(150, 32, 48);
  const p = geo.attributes.position, cols = new Float32Array(p.count * 3);
  const a = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 150;
    let k = 0;
    while (k < SKY_STOPS.length - 2 && y > SKY_STOPS[k + 1][0]) k++;
    const t = clamp((y - SKY_STOPS[k][0]) / (SKY_STOPS[k + 1][0] - SKY_STOPS[k][0]));
    a.set(SKY_STOPS[k][1]).lerp(b.set(SKY_STOPS[k + 1][1]), t);
    cols[i * 3] = a.r; cols[i * 3 + 1] = a.g; cols[i * 3 + 2] = a.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

const cloudCache = new Map();
export function cloudTexture(seed) {
  if (cloudCache.has(seed)) return cloudCache.get(seed);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d'); const r = rng(seed * 7919 + 13);
  for (let i = 0; i < 9; i++) { r(); }
  // a row of low puffs plus a few taller ones in the middle, so it reads as a cumulus, not a smudge
  const puffs = [];
  for (let i = 0; i < 7; i++) puffs.push([96 + i * 53 + r() * 22, 168 - r() * 10, 40 + r() * 20]);
  for (let i = 0; i < 4; i++) puffs.push([165 + i * 62 + r() * 24, 130 - r() * 26 + Math.abs(i - 1.5) * 10, 46 + r() * 24]);
  for (const [cx, cy, rad] of puffs) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.7, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill();
  }
  x.globalCompositeOperation = 'source-atop';
  const s = x.createLinearGradient(0, 125, 0, 215); s.addColorStop(0, 'rgba(214,228,242,0)'); s.addColorStop(1, 'rgba(190,212,236,.9)');
  x.fillStyle = s; x.fillRect(0, 0, 512, 256);
  x.globalCompositeOperation = 'destination-out';
  const cut = x.createLinearGradient(0, 180, 0, 216); cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = cut; x.fillRect(0, 180, 512, 76);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  cloudCache.set(seed, t);
  return t;
}

export function makeCloudSprite(seed, w, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: cloudTexture(seed), transparent: true, depthWrite: false, fog: true, opacity, toneMapped: false });
  const s = new THREE.Sprite(m);
  s.scale.set(w, w / 2, 1);
  s.userData.base = opacity;
  return s;
}

function radialTexture(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let glareTex = null;
export function makeGlare(size) {
  glareTex = glareTex || radialTexture([[0, 'rgba(255,252,236,1)'], [0.1, 'rgba(255,246,214,.9)'], [0.28, 'rgba(255,238,190,.32)'], [1, 'rgba(255,238,190,0)']], 256);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glareTex, transparent: true, depthWrite: false, depthTest: true, fog: false, toneMapped: false }));
  s.scale.set(size, size, 1);
  return s;
}

let puffTex = null;
export function puffTexture() {
  puffTex = puffTex || radialTexture([[0, 'rgba(255,255,255,1)'], [0.55, 'rgba(255,255,255,.92)'], [1, 'rgba(255,255,255,0)']], 64);
  return puffTex;
}

// ---------------------------------------------------------------- contact shadows

let blobTex = null;
const planeGeo = () => new THREE.PlaneGeometry(1, 1);
export function blobShadow() {
  blobTex = blobTex || radialTexture([[0, 'rgba(19,38,31,.58)'], [0.45, 'rgba(19,38,31,.36)'], [1, 'rgba(19,38,31,0)']]);
  const m = new THREE.Mesh(planeGeo(), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}
// height above the surface drives how faint and wide the blob gets
export function placeBlob(blob, x, surfaceY, z, h, footprint) {
  const k = 1 - clamp(h / 5);
  blob.visible = k > 0.01;
  blob.position.set(x, surfaceY + 0.012, z);
  blob.material.opacity = 0.9 * k;
  const s = footprint * (1 + Math.max(0, h) * 0.15);
  blob.scale.set(s, s * 0.8, 1);
}

let aoTex = null;
function aoTexture() {
  if (aoTex) return aoTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.shadowColor = 'rgba(19,38,31,1)'; x.shadowBlur = 20; x.shadowOffsetX = 300;
  x.fillStyle = '#000';
  roundRect(x, 24 - 300, 24, 80, 80, 26); x.fill();
  aoTex = new THREE.CanvasTexture(c); aoTex.colorSpace = THREE.SRGBColorSpace;
  return aoTex;
}
export function aoDecal(w, d, opacity = 0.35) {
  const m = new THREE.Mesh(planeGeo(), new THREE.MeshBasicMaterial({ map: aoTexture(), transparent: true, depthWrite: false, opacity, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.scale.set(w * 1.55, d * 1.55, 1);
  m.position.y = 0.008;
  m.renderOrder = 1;
  return m;
}

// ---------------------------------------------------------------- canvas textures

export function roundRect(x, l, t, w, h, r) {
  x.beginPath();
  x.moveTo(l + r, t);
  x.arcTo(l + w, t, l + w, t + h, r);
  x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r);
  x.arcTo(l, t, l + w, t, r);
  x.closePath();
}

const texCache = new Map();
const redraws = [];
export const DISPLAY_FONT = '"Bricolage Grotesque","Avenir Next",system-ui,sans-serif';

// Resolves once the display font is usable; every label drawn before that is drawn again.
export const fontsReady = (async () => {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('800 64px "Bricolage Grotesque"'), document.fonts.load('700 64px "Bricolage Grotesque"')]),
      new Promise(res => setTimeout(res, 3500))
    ]);
  } catch (e) { /* the fallback face is fine */ }
  redraws.forEach(fn => fn());
})();

// Cached by key. Cached textures are shared and never disposed with a model.
export function labelTexture(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const paint = () => { x.save(); x.clearRect(0, 0, w, h); draw(x, w, h); x.restore(); t.needsUpdate = true; };
  paint();
  redraws.push(paint);
  texCache.set(key, t);
  return t;
}

function bumpTexture(key, draw, repeat) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  texCache.set(key, t);
  return t;
}
const noiseBump = () => bumpTexture('bump-noise', x => {
  const r = rng(99); const img = x.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) { const v = 96 + r() * 70; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  x.putImageData(img, 0, 0);
}, 2);
const dotBump = () => bumpTexture('bump-dots', x => {
  x.fillStyle = '#606060'; x.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) {
    const cx = i * 128 / 12 + (j % 2) * 5.3 + 3, cy = j * 128 / 12 + 5;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, 5);
    g.addColorStop(0, '#e8e8e8'); g.addColorStop(1, '#606060');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 5, 0, 7); x.fill();
  }
}, 3);

// pebbled grain, so pressed foam never reads as smooth plastic
const foamMap = () => {
  if (texCache.has('foam-grain')) return texCache.get('foam-grain');
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
  const r = rng(17);
  for (let i = 0; i < 520; i++) { x.fillStyle = `rgba(150,138,104,${0.1 + r() * 0.2})`; x.beginPath(); x.arc(r() * 128, r() * 128, 0.6 + r() * 1.5, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  texCache.set('foam-grain', t);
  return t;
};

// ---------------------------------------------------------------- materials

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, metalness: 0, ...o });

// Clear things gain opacity at grazing angles, so their outline reads against a pale sky.
function fresnelAlpha(mat, edge) {
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      `float fres = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
       diffuseColor.a = mix(diffuseColor.a, ${edge.toFixed(2)}, fres);
       #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'fresnel-' + edge.toFixed(2);
  return mat;
}

export const M = {
  std, phys,
  toy: (color, o = {}) => phys(color, { roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, ...o }),
  toyInside: color => std(new THREE.Color(color).multiplyScalar(0.45), { roughness: 0.8, side: THREE.BackSide }),
  metal: (color, o = {}) => std(color, { metalness: 1, roughness: 0.28, ...o }),
  paper: (color, o = {}) => std(color, { roughness: 0.95, bumpMap: noiseBump(), bumpScale: 1, ...o }),
  foam: () => std('#efeadb', { roughness: 0.92, map: foamMap(), bumpMap: dotBump(), bumpScale: 3 }),
  film: (o = {}) => phys('#f5f8fb', {
    roughness: 0.3, transparent: true, opacity: 0.93, side: THREE.DoubleSide,
    sheen: 0.6, sheenColor: new THREE.Color(0xffffff), clearcoat: 0.4, ...o
  }),
  rubber: (o = {}) => std('#ffffff', { roughness: 0.85, ...o })
};

// Glass in two passes, no transmission: a glossy outer skin and a faint inner shell.
export function glassMesh(geo, tint, { opacity = 0.22, edge = 0.86, inner = true } = {}) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(geo, fresnelAlpha(phys(tint, {
    roughness: 0.05, transparent: true, opacity, clearcoat: 1, clearcoatRoughness: 0.05,
    ior: 1.5, envMapIntensity: 2.2, depthWrite: false
  }), edge));
  outer.renderOrder = 3;
  g.add(outer);
  if (inner) {
    const shell = new THREE.Mesh(geo.clone().scale(0.97, 0.985, 0.97), phys(tint, {
      roughness: 0.1, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false, envMapIntensity: 1.6
    }));
    shell.position.y = 0.008;
    shell.renderOrder = 2;
    g.add(shell);
  }
  return g;
}

// ---------------------------------------------------------------- draw call saver

// Merge every plain mesh under root that shares a material (and shadow flags) into one mesh.
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map(), gone = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.keep || o.material.transparent) return;
    const k = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
    if (!buckets.has(k)) buckets.set(k, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, list: [] });
    buckets.get(k).list.push(o);
  });
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const wantColor = !!b.mat.vertexColors;
    const geos = b.list.map(o => {
      const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const out = new THREE.BufferGeometry();
      const n = src.attributes.position.count;
      out.setAttribute('position', src.attributes.position);
      if (!src.attributes.normal) src.computeVertexNormals();
      out.setAttribute('normal', src.attributes.normal);
      out.setAttribute('uv', src.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      if (wantColor) out.setAttribute('color', src.attributes.color);
      out.applyMatrix4(inv.clone().multiply(o.matrixWorld));
      return out;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.cast; m.receiveShadow = b.recv;
    root.add(m);
    gone.push(...b.list);
  }
  gone.forEach(o => { o.parent.remove(o); o.geometry.dispose(); });
  return root;
}

// A model's own bounds, for fitting it on a turntable or in a bin.
export function measure(obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj, true);
  return { size: box.getSize(new THREE.Vector3()), center: box.getCenter(new THREE.Vector3()), min: box.min.clone(), max: box.max.clone() };
}

// Frees geometry and materials. Cached canvas textures are shared, so they stay.
export function disposeTree(obj) {
  obj.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.isSprite) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
}
