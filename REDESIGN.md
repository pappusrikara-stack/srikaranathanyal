# Trash or Treasure: Redesign Plan ("The Sorting Yard")

Written for the implementer. Build it in one pass, in the order listed in section 9. Every number here is a starting value. Tune by screenshot, but keep the structure.

---

## 0. Hard rules (read before touching anything)

A live A/B test is running on this page. Breaking it costs more than any visual gain.

**Locked files. Do not edit at all:**

| File | SHA-256 today (must match after the redesign) |
| --- | --- |
| `site/assets/js/experiment.js` | `6d7a0e030e219e2b88ce0796e243856cc58e86a45600995126c2637ce5ccad3c` |
| `site/assets/js/config.js` | `2e0ca7acf0c5bd21c065f391bd0465be7f7c85e27f13be874d4f9761b0b1c502` |

That freezes: the flag `sorting_coach`, the event names, the exposure point (`experiment.start()` on the Start press), the visitor ID, the `?coach=` override, the offline fallback, the 8 practice and 10 final items with their order, bins, reasons and model keys, `PASS_MARK`, and the version labels.

**`game.js`: the flow is locked.** Do not change `startFlow`, `begin`, `advance`, `finish`, the `S` state object, the `S.counted` / `S.played` logic, the `again-btn` flow, the key handler's rules, any `experiment.track(...)` call, or `setTimeout(advance, reduced() ? 0 : 220)`. No timing changes anywhere: the new 3D animations run alongside the existing timers and never delay them. The only edits allowed in `game.js` are the hooks listed in section 6.4 and the results markup in 6.7.

**The only difference between versions stays exactly this:**
- `control`: the guide card before practice, and no feedback during practice.
- `instant_feedback`: no guide, and a right/wrong reveal with the one-line reason after each practice item.

**No hints, ever, outside two places.** New juice (motion, lids, flights, puffs, hover peeks) must be identical in both versions and must never reveal or hint at correctness: no correct-only animation, sound, color, streak or running score. The only places correctness may show are (1) the `instant_feedback` practice reveal and (2) the final results screen. No timer. The final round gives no help: models, labels and colors must not hint at the bin (rules in 3.8).

**The reveal must not get stronger.** Today the reveal tells you which bin is right and why. The 3D reveal may show the same fact (the right bin's lid pops), and nothing more. No "item hops out of the wrong bin into the right one". Changing how much the treatment teaches mid-test would muddy the result.

**Stack:** plain HTML, CSS, vanilla JS modules. No npm, no build step. Only `three@0.170.0` from the existing import map and its `three/addons/` path on jsdelivr. New JS modules are fine. Same folder layout.

**Copy:** existing headline copy from DESIGN.md stays verbatim. The experiment section stays truthful: the live experiment has ONE metric (share who pass the final round), and some traffic is simulated. New copy: plain short sentences, no em dashes, none of: leverage, seamless, empower, unlock, robust, actionable, data-driven, solutions, testament, landscape, delve, elevate. No invented stats, results or testimonials. This plan adds almost no new copy; where it does, the exact words are given.

**Testing:** always load with `?coach=control` or `?coach=instant_feedback`. Never press Start without one of them.

---

## 1. Honest critique of the current site

I served `site/` and walked it in headless Chrome at 1440x900, plus the review screenshots at 375 wide.

**Hero, rendering.** `NoToneMapping`, a weak RoomEnvironment (0.5) and a flat hemisphere light make every surface read as matte clay with no highlights. `shadow.radius` is set while using `PCFSoftShadowMap`, which ignores radius, so shadows are hard-edged where they exist and missing where items hover (nothing grounds the falling items until they land). Colors are fine but there is no light direction story: no warm key, no cool fill, no rim.

**Hero, models.** The plastic bag is a faceted icosahedron: it reads as a rock or a crumpled sheet of foil. The foam takeout box reads as a white brick or a book. The banana peel is three flat yellow ribbons on a cylinder and reads as a bird. The bins are open crates with flat white extruded icons and no lids, so the most important objects in the story are the least characterful. The belt is a grey slab with `<` chevrons that look like UI arrows.

**Hero, clouds and space.** The clouds are clusters of spheres with emissive white: they look like cotton balls, they cover the headline area at progress 0 and 0.3, and they are the first thing your eye lands on. At progress 0 the bottom 40 percent of the frame is empty haze. At progress 1 the top 35 percent and bottom 25 percent are empty canvas, and the scene is a belt on an infinite floor with no edge, so nothing feels like a place. At 0.62 the drop-off bin is cut by the right edge and the caption sits on top of the belt legs.

**Hero, motion.** Items in the sky are driven only by scroll, so at rest they freeze (DESIGN.md asks for "alive, never frozen"). The camera eases in and out at every keyframe, so it stops four times on the way down. The landing in bins has no payoff: items just appear inside open crates.

**Game.** The 3D strip shows a belt and one small item; the bins that matter are flat HTML buttons below, so the 3D scene and the choice are disconnected. After a pick nothing happens: 220 ms later the next item slides in. At 1440x900 the bin buttons sit at the very bottom of the viewport and the instant-feedback panel falls below the fold. The start screen art (CSS bars) reads as a placeholder. The results screen is a ring and a long list of grey rows: correct but flat, and the final items never get shown again.

**Sections.** Bins cards are a good idea (cards shaped like bins) but the staggered offsets make uneven bottoms and it reads unfinished. The experiment section and the FAQ share the same skeleton (kicker and headline left, stack of white cards right). The "split" lane diagram is too small to read in a video. The fixed background has red and grey blobs that look like stains on the paper.

**Mobile.** The static hero puts the copy at the top and tiny bins at the very bottom with a large empty gap in between. In the game at 375 wide the nav overlaps the card, the item is small, and two of the four buttons are below the fold.

**Experiment note (no change, just awareness).** The bins section lists several final-round answers (chip bags, paper cups, old phones, cereal boxes, CFL bulbs, coffee grounds). That is the same for both versions, so it does not bias the comparison, but it can raise pass rates for anyone who reads it. Do not change it now: changing content mid-test changes the test. Same for the hero, which shows five practice items going into their bins.

---

## 2. Art direction and the signature element

### Direction: "The Sorting Yard"

A small, bright toy diorama floating in a clear morning sky. A round concrete sorting pad with a soft grass rim and a warm clay underside, a sunflower-yellow conveyor, and four chunky wheelie bins in the existing bin colors. Everything is rounded, satin plastic, lit by a warm low sun from the upper right with a cool sky fill and a white rim light. Think of a well-lit product photo of a designer toy set. It is ours: no game, studio or brand look is referenced, and no real logos appear anywhere.

Rules that keep it one world:
- Palette: the four bin colors are reserved for bins and bin UI. The machine color is sunflower `#ffc83d`. Items use their own natural materials plus an item palette (3.8). Sky `#7fbdf0` to `#cfe6f4` to page canvas `#eef2ea`.
- Shape: no sharp box corners anywhere. Every box is a RoundedBox or squircle with bevel radius at least 6 percent of its smallest side.
- Light: one warm key, one cool fill, one rim. Contact shadows under everything that touches something.
- Type and page tokens stay as they are (Bricolage Grotesque, Atkinson Hyperlegible, JetBrains Mono; the `:root` palette).

### Signature: "The Gulp"

The four bins have hinged lids that flip open, catch an item, and snap shut with a squash-and-bounce, like a friendly mouth. It is the one bold idea and it appears in every place a bin appears:

1. **Hero:** each falling item arcs off the belt, its bin's lid flips open, the item drops in, the lid snaps shut and the bin squashes. In the last beat all four lids pop open together in a wave and rest ajar, showing the sorted items inside. That resting frame is the end of the scroll and the static hero.
2. **Game:** when the player picks a bin, the item flies into the bin they picked (never the correct one, unless the pick was correct) and that bin gulps. Same motion in both versions, in practice and final. Hovering or focusing a bin button makes that bin's lid peek open.
3. **Bins section:** the CSS bin cards' lids flip open in a wave once when the section enters, and peek on hover.

Loudness test: remove the lids and the hero ending, the game's core feedback loop and the video's best shot all disappear. It is a real signature.

---

## 3. Rendering system (new module `site/assets/js/world.js`)

Both the hero and the game stage import one shared rig, so they look like the same world.

### 3.1 Renderer

```js
export function makeRenderer(canvas, { alpha = false, maxDpr = 1.75 } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping;   // r162+. Keeps the bin colors true; ACES would shift the blue.
  r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;      // PCF honors shadow.radius; PCFSoft ignores it
  r.setPixelRatio(Math.min(devicePixelRatio || 1, maxDpr));
  return r;
}
```
DPR caps: hero 1.75, game stage 2.0 (its canvas is small).

### 3.2 Environment and lights

```js
export function addLightRig(renderer, scene, { shadowSize = 2048, frustum = 11 } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.8;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xdcefff, 0xf2e6d0, 0.7));

  const key = new THREE.DirectionalLight(0xfff0d9, 2.6);        // warm low sun, upper right front
  key.position.set(8, 16, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -frustum, right: frustum, top: frustum, bottom: -frustum, near: 1, far: 50 });
  key.shadow.radius = 3; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025;

  const fill = new THREE.DirectionalLight(0xcfe3ff, 0.6);        // cool sky fill, left
  fill.position.set(-10, 6, 4);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);         // white rim from behind, edges pop
  rim.position.set(-3, 8, -12);
  scene.add(key, key.target, fill, rim);
  return { key, fill, rim };
}
```
Check after wiring: sample the front face of each bin in a screenshot. Hue must be within about 8 degrees of its CSS token and not blown out. If bins look washed, lower `environmentIntensity` to 0.65 before touching the key.

### 3.3 Sky dome (replaces the gradient plane and the floor plane)

`SphereGeometry(150, 32, 16)`, `side: BackSide`, `MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false })`, `renderOrder = -1`. Color each vertex by its normalized `y` (direction from center):

| y | color |
| --- | --- |
| 1.0 | `#6fb2ec` |
| 0.55 | `#9fcdf2` |
| 0.2 | `#cfe6f4` |
| 0.0 | `#f1f3ea` (warm horizon haze) |
| -0.15 and below | `#eef2ea` (exact page canvas, so the hero's bottom blends into the page) |

Every frame, `dome.position.copy(camera.position)` so it behaves like an infinite backdrop. Fog: `new THREE.Fog(0xeef4ef, 35, 110)` (only far clouds feel it). Set the `.stage` CSS background to the same top-to-bottom gradient so there is no flash before WebGL paints.

### 3.4 Clouds (replace the sphere clusters entirely)

Billboard sprites with a canvas-drawn texture. Delete `makeCloud`.

```js
export function cloudTexture(seed) {          // 512x256, 3 variants (seed 1, 2, 3), cached
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d'); const r = rng(seed);
  for (let i = 0; i < 9; i++) {
    const cx = 90 + r() * 330, cy = 120 + r() * 50, rad = 55 + r() * 70;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill();
  }
  // flat, faintly shaded underside: soft blue-grey band, then cut the bottom off
  x.globalCompositeOperation = 'source-atop';
  const s = x.createLinearGradient(0, 120, 0, 230); s.addColorStop(0, 'rgba(214,228,242,0)'); s.addColorStop(1, 'rgba(196,214,232,.85)');
  x.fillStyle = s; x.fillRect(0, 0, 512, 256);
  x.globalCompositeOperation = 'destination-out';
  const cut = x.createLinearGradient(0, 190, 0, 236); cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = cut; x.fillRect(0, 190, 512, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
```
`SpriteMaterial({ map, transparent: true, depthWrite: false, fog: true })`, sprite scale `w x w/2` with `w` 8 to 18.

Two groups:
- **High clouds** (6 sprites): y 15 to 25, z -14 to -6, placed so none overlaps the caption box (left 42 percent of the screen) at progress 0 to 0.3. Verify by screenshot.
- **Cloud sea** (16 sprites): y 9.5 to 11.5, x -24 to 24, z -18 to 6, w 10 to 16. This fills the empty bottom of the opening frame with a bright cloud floor, and the camera descends through it around progress 0.36 to 0.42 (the best two seconds of the demo video). Any sprite within 8 units of the camera fades: `opacity = base * clamp((dist - 2) / 6)`. Keep sprites that cross in front of the camera at screen x greater than 50 percent so they never pass over a caption.

### 3.5 Contact shadows

The key light handles bins, belt and island. Add two cheap fakes:
- **Blob shadow under every item**, always: a `PlaneGeometry(1, 1)` with a 128px canvas radial gradient (`rgba(19,38,31,.55)` center to 0 at the edge), `MeshBasicMaterial({ transparent: true, depthWrite: false })`, laid flat 0.01 above the surface under the item. Height `h` above the surface: `opacity = 0.9 * (1 - clamp(h / 5))`, `scale = footprint * (1 + h * 0.15)`. Surface is the belt top when the item is over the belt, the pad otherwise. Hide it once the item is inside a bin. This grounds the falling items, which today float with nothing under them.
- **Baked AO** under each bin, each belt leg and the turntable: same idea with a rounded-rectangle gradient texture, opacity 0.35, never moves.

### 3.6 Materials (shared factory in `world.js`)

| Name | Material | Settings |
| --- | --- | --- |
| `toy(color)` bins, lids, frame | MeshPhysicalMaterial | roughness 0.42, clearcoat 0.5, clearcoatRoughness 0.35 |
| `toyInside(color)` bin interiors | MeshStandardMaterial | color times 0.45, roughness 0.8 |
| `metal(color)` cans, caps, bulb base | MeshStandardMaterial | metalness 1, roughness 0.28 |
| `paper(color)` cardboard, napkin, cup, filter | MeshStandardMaterial | roughness 0.95, `bumpMap` = 128px noise canvas, bumpScale 1 |
| `foam` | MeshStandardMaterial | color `#f6f3ea`, roughness 0.9, `bumpMap` = 128px dot-grid canvas (pebbled foam), bumpScale 1.5 |
| `film` plastic bag | MeshPhysicalMaterial | color `#f5f8fb`, roughness 0.35, transparent, opacity 0.9, side DoubleSide, sheen 0.6, sheenColor white, clearcoat 0.4 |
| `glass(tint)` jar, bottle, bubble wrap | MeshPhysicalMaterial, two passes | outer: transparent, opacity 0.28, roughness 0.05, clearcoat 1, ior 1.5, envMapIntensity 2.2, depthWrite false. Inner shell: same geometry scaled 0.97, side BackSide, opacity 0.12. No `transmission` (it adds a full extra render pass). |
| `rubber` belt | MeshStandardMaterial | color `#2f3437`, roughness 0.85, cleat texture map |
| `pad` island top | MeshStandardMaterial | color `#f2ede2`, roughness 0.9, painted canvas map (3.7) |

Never use `flatShading` on items (it is the main reason the bag looks like a rock).

### 3.7 Canvas textures

One helper `labelTexture(w, h, draw)` that creates a canvas, runs `draw(ctx)`, returns a CanvasTexture with `colorSpace = SRGBColorSpace` and `anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())`. Before drawing any text, `await document.fonts.load('800 64px "Bricolage Grotesque"')` (fall back silently).

Uses:
- **Bin fronts:** the bin's icon (same shapes as the SVG symbols in index.html: recycle arrows, leaf, trash can, down arrow into tray) in white, with the bin name under it in white Bricolage 800 caps ("RECYCLE", "COMPOST", "TRASH", "DROP-OFF"). 512x512. Bins may say their own name; that is the bin, not the item.
- **Pad top:** 1024x1024: a soft white rounded "parking bay" in front of each bin (alpha 0.7) and a dashed walkway line. No text.
- **Item labels (P2):** see 3.8 for what is allowed.

### 3.8 The no-hint rule for items (final round especially)

1. **Decorative color** (labels, caps, bands, stripes, screen icons) uses only the item palette: sunflower `#ffc83d`, tangerine `#ff8a3d`, berry `#c2368f`, lilac `#8f7cf0`, cream `#fff6e5`, kraft `#c9965f`, charcoal `#2b2f33`. Never blue, green, mid-grey or red decoration.
2. **Natural material color** is allowed because it is what the item is: banana yellow, apple skin, coffee brown, steel, aluminum, glass, kraft paper.
3. **No symbols or words that point to a bin:** no recycling arrows, leaves, "recyclable", "compostable", "eco", resin codes, arrows, or "take back" text. Allowed invented words only: "FIZZ" (soda can), "SOUP" (steel can), "OAT RINGS" (cereal), "CRUNCH" (chip bag), "1.5V" (battery), "SPRING" (water bottle). No real brands.

Current violations to fix: water bottle cap and wave are recycle blue; chip bag foil is drop-off red; cereal box flap is red and stripe is green; steel can stripe is red; soda can band is red; phone screen icons use all four bin colors. New colors: water bottle cap lilac, label cream with a lilac line; chip bag tangerine foil with a sunflower burst; cereal box sunflower body, berry flap, lilac stripe; steel can cream label with tangerine band; soda can berry and tangerine; phone icons in sunflower, tangerine, berry, lilac.

### 3.9 Performance budget (mid laptop, 60 fps)

- Hero: under 120 draw calls (merge static meshes per material with `mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js`: belt frame, legs, island layers, bin bodies), under 200k triangles, shadow map 2048 (1024 when the stage is under 1100px wide), DPR cap 1.75.
- Game stage: under 80 draw calls, shadow map 1024, DPR cap 2.
- **Render only when needed (hero):** keep the current rest-when-converged rAF loop. Add one idle mode: while progress is under 0.28 and the hero is on screen and the tab is visible, render at 30 fps so the sky items keep slowly turning. Past 0.28, render only while `shown` is converging. Off screen, nothing.
- **Game stage:** render loop runs only while the start or play screen is shown AND the card intersects the viewport AND the tab is visible. Otherwise stop.
- **Adaptive quality:** in each loop, track the median frame time over the first 60 busy frames. Over 20 ms: DPR to 1.25 and shadow map to 1024. Still over 28 ms: items stop casting real shadows (blob shadows remain) and hide every other cloud-sea sprite. Never step back up within a session.
- Three.js loads once (shared import map). Two WebGL contexts at most at any time, plus one short-lived context for results thumbnails (6.7).

---

## 4. Models (`models.js`, rebuilt; same keys as `config.js`)

Every builder still returns a Group resting on y = 0, same function names (`config.js` refers to them by key). Ranked worst first. P1 items are marked.

**Bins (P1, the signature).** New `makeBin(kind)` returning `{ group, lid, body }`.
- Body: a tapered rounded-square tub. Build from `CylinderGeometry(1, 1, h, 48, 1, true)` and remap each vertex's angle to a squircle: `r(θ) = (|cos θ|^n + |sin θ|^n)^(-1/n)` with n = 5, then scale x by half-width and z by half-depth, and scale both by 0.88 at the bottom ring (taper). Width 1.9, depth 1.6, height 1.75. Inner wall: same geometry at 0.94 scale, `side: BackSide`, `toyInside`. Floor: a `ShapeGeometry` of the squircle at y 0.12. Rim: a `TubeGeometry` along a closed squircle `CatmullRomCurve3` (48 points), radius 0.07.
- Lid: `ExtrudeGeometry` of the squircle shape (outline 0.12 larger than the rim), depth 0.12, bevel 0.04, color = bin color times 0.82. Put it in a pivot Group placed at the back top edge (`z = -d/2 - 0.04`, `y = h`). Open = `pivot.rotation.x = -angle`, angle 0 (closed) to 1.95 rad (wide open). Two small hinge cylinders and a back handle tube in the lid color.
- Front decal: plane with the bin's label texture (3.7), tilted to match the taper: `rotation.x = -atan((1 - 0.88) * halfDepth / h)`, 0.01 in front of the face.
- Two wheels at the back bottom (radius 0.22, charcoal).
- Expose `bin.setLid(angle)` and `bin.setSquash(s)` (scales body y by `1 - s`, x and z by `1 + s / 2`, pivot at the base).

**Plastic grocery bag (P1).** Worst model. Rebuild as a real sack: `CylinderGeometry(0.5, 0.55, 1.1, 40, 24, true)`, scale z by 0.4 (a gusseted bag). Bottom: for vertices with y below -0.45, pull z to 0 (a flat seam). Top: for y above 0.3, pinch z toward 0 except near x = ±0.42 (the two handle corners), and lower the vertices near x = 0 by up to 0.18 to make the mouth dip. Crinkle along the normal: `0.025 * (sin(9y + 3x) + sin(13x - 5y) * 0.6 + hash noise * 0.5)`. `computeVertexNormals()`. Handles: two `TubeGeometry` loops (half ellipse, radius 0.03) rising from the top corners. Material `film`. A soft lilac stripe band is optional; no words.

**Foam takeout box (P1).** A clamshell, not a brick. Bottom tray: RoundedBox 1.4 x 0.38 x 0.95 with a thin flange (RoundedBox 1.52 x 0.05 x 1.07) at its top edge. Lid: a domed RoundedBox 1.4 x 0.3 x 0.95 whose top vertices are pushed up by `0.06 * (1 - x² - z²)` normalized, plus its own flange, hinged at the back, open 35 degrees. A front latch tab. Material `foam` (the dot-grid bump is what makes it read as foam).

**Banana peel (P1).** Four petals with real thickness. Each petal: a `LatheGeometry` of a banana cross-section profile limited to `phiLength = Math.PI / 2`, then bent: for each vertex, rotate outward and downward by `t² * 1.6 rad` where t is the height fraction, so the petals flop open. Outer: `MeshStandardMaterial` yellow `#f6c744` with a 256px canvas map of a few brown sugar spots, FrontSide. Inner: cream `#f3e7b8`, BackSide. Stem: tapered cylinder, kraft brown, dark tip. Lay it on its side, rotated 0.4 rad, so it reads as a peel from the camera.

**Used paper napkin (P1).** `PlaneGeometry(1.1, 1.1, 28, 28)` rotated flat, displaced: `y = 0.07 sin(3x) cos(2z) + 0.05 cos(5z + 1) + 0.04 crumple noise`, corners lifted by `0.12 * (|x| * |z|)`. Material `paper` white with a canvas map that has one soft pinkish-brown sauce stain ring. Smooth normals.

**Coffee grounds (P1).** Today it is a ceramic mug, which reads as "a mug". Rebuild as a used paper filter: a fluted cone from `LatheGeometry` (profile from radius 0.2 at the bottom to 0.6 at the top, height 0.75) with 24 pleats (radius times `1 + 0.05 * sin(24θ)` after the lathe), `paper` in kraft-white `#efe6d4`. Inside, a dark mound (current mound code, smooth shading) and a few loose grounds on the surface.

**Clouds, belt, island** (P1): see 3.4 and below.

**Belt (P1).** Length 11.5, width 1.9, top at y 2.3. Rubber surface: RoundedBox(len, 0.12, width - 0.25) in `rubber` with a 256x64 cleat texture (base `#2f3437`, a `#3d4348` bar 10px wide every 64px, a faint highlight line), repeat `len / 1.0`. Belt motion = texture offset (keep `setOffset`). Side rails: RoundedBox(len + 0.5, 0.36, 0.2, r 0.08) in `toy('#ffc83d')`. End rollers radius 0.26 under each end, charcoal, sunflower end caps. Legs: three pairs of RoundedBox 0.26 x h x 0.26 in warm white `#f1ead8` with round feet pads and one cross brace each. No chevrons.

**Island (P1).** The round sorting pad that makes the scene a place.
- Pad: `CylinderGeometry(8.9, 8.9, 0.5, 64)`, top at y 0, `pad` material with the painted map.
- Grass rim: `CylinderGeometry(9.35, 9.35, 0.32, 64)`, top at y -0.04, color `#b5d99a`, roughness 1.
- Underside: `LatheGeometry` profile `[(9.3,-0.3),(8.6,-0.9),(7.2,-1.9),(5.2,-3.1),(3.0,-4.4),(1.2,-5.4),(0,-5.9)]`, 48 segments, vertex colors in bands by y: above -0.9 `#d8c3a0`, to -2.2 `#c9ad86`, below `#b8996f`. A few small rounded rocks poking out of the underside (P2).
- Props (P2, instanced, never in front of the bins): three round trees (sphere crowns `#a9d18e`, kraft trunks), one bench, a ring of short fence posts on the rim.

**Other models, P2 polish:**
- Soda can and steel can: add canvas labels (3.8 words and colors), keep lathe bodies, add a rolled rim on the steel can.
- Battery: label "1.5V" plus a "+" in cream on a tangerine and charcoal wrap.
- Cereal box: canvas front with "OAT RINGS", a bowl drawing, sunflower and berry; slightly bulged faces (push face vertices out by 0.03 at center).
- Chip bag: keep the pillow deformation (it is good), tangerine foil (`metalness 0.6, roughness 0.3`), canvas front "CRUNCH" with a sunflower burst.
- Water bottle: add three horizontal grip ribs to the lathe profile, lilac cap, cream label "SPRING".
- Apple core: one lathe with a pinched waist (profile narrows to radius 0.16 at mid height), vertex color: skin red at the top and bottom 22 percent, cream flesh in between, seeds and stem as now.
- Phone: screen with a soft gradient canvas (sunflower to lilac) and the icon grid recolored; keep the crack.
- Bubble wrap: `InstancedMesh` for the 24 bubbles (one draw call), sheet slightly curled (bend z by `0.15 x²`), `glass`.
- Glass jar, cardboard, paper cup, CFL bulb: material swap only (they already read correctly).

---

## 5. The hero scroll journey

### 5.1 Structure

- `.hero` height 560vh becomes **640vh** (scroll range 540vh, so each of four beats gets about 135vh). Update the comment in hero.js that says 560vh.
- Caption bands keep their copy and their entrance personalities. New ranges:

| Band | data-a | data-b | fx | Copy (verbatim) |
| --- | --- | --- | --- | --- |
| b1 | 0 | 0.24 | blur | "Trash or treasure?" / "Most things you throw away have a right place to go." |
| b2 | 0.22 | 0.48 | drift | "A can. A bag. A battery. They all look like trash." |
| b3 | 0.46 | 0.72 | punch | "One wrong item can send a whole load of recycling to the landfill." |
| b4 | 0.70 | 1 | rise, data-ramp 0.06 | "Learn to sort it right in two minutes." / "Play the sorting game" |

- Keep `RAMP` at 0.037 (about 20vh at the new length).
- Keep `setViewOffset` (action at 67 percent of the width). Composition rule: at every progress value, nothing but sky and clouds sits behind the caption box. If the belt or a bin enters that box, move the camera target, not the captions.

### 5.2 World layout (constants at the top of hero.js)

```
Island center (0, 0, 0), pad top y = 0
BIN_X = [-3.3, -1.1, 1.1, 3.3], BIN_Z = 1.7   (recycle, compost, trash, drop-off)
Belt center (0.4, 2.3, -0.9), length 11.5, items travel toward -x
V = 6 (belt world units per unit of progress)
```

### 5.3 Beats

| Progress | Beat | What happens | Camera position | Camera target |
| --- | --- | --- | --- | --- |
| 0.00 | Sky | Five items hang among high clouds above the cloud sea, slowly turning (idle, 3.9). | (2.0, 18.5, 15.5) | (1.6, 18.2, 0) |
| 0.22 | Sky, leaving | Same, sway fading out by 0.30. | (2.0, 18.0, 15.0) | (1.6, 17.6, 0) |
| 0.40 | Through the clouds | Items tumble down; the camera drops through the cloud sea (y about 10); the island appears below. | (2.6, 11.0, 14.5) | (1.2, 7.5, 0) |
| 0.52 | Arrival | Items reach the belt in sequence and squash on landing. | (4.6, 5.6, 12.0) | (0.8, 2.6, 0) |
| 0.64 | Belt | 3/4 view from the front right at belt height; items ride left. | (5.5, 4.6, 11.0) | (0.5, 2.4, 0) |
| 0.80 | The Gulp | Items arc off the belt one by one; each lid opens, catches, snaps shut. | (4.0, 5.2, 12.5) | (0, 1.6, 0.5) |
| 1.00 | Rest | Camera cranes up and back to a high 3/4 diorama view. All four lids pop open in a wave and rest ajar with the sorted items visible. | (2.6, 7.4, 16.0) | (0, 1.0, 0.4) |

Camera fov 36 at 0.00 easing to 34 at 1.00.

**Smooth camera, no stops.** Today the camera eases in and out between each keyframe, so it stops at each one. Instead: build two `CatmullRomCurve3` (type `'centripetal'`), one through the positions and one through the targets. Map progress to curve parameter `u` piecewise-linearly so each keyframe's progress lands at `u = i / (n - 1)`, and apply smoothstep only on the first and last segments. Then `camera.position.copy(posCurve.getPoint(u))`, `camera.lookAt(targetCurve.getPoint(u))`.

**Aspect fit.** Keep the current idea of a distance factor: `fitK = Math.max(1, (16 / 10) / aspect)`; final position = `target + (position - target) * fitK`. At every progress, the four bins must be fully in frame from 0.62 on (no cut drop-off bin).

### 5.4 Items (keep the five; band 2 names the can, the bag and the battery)

| Item | Bin | Hang (x, y, z) | Lands (tL) | Hops (tH) | Rest slot in bin |
| --- | --- | --- | --- | --- | --- |
| sodaCan | recycle (0) | (0.6, 18.6, 1.0) | 0.53 | 0.76 | x 0 |
| plasticBag | drop-off (3) | (3.9, 19.6, -0.6) | 0.56 | 0.79 | x +0.4 |
| batteryAA | drop-off (3) | (-0.6, 17.4, 0.4) | 0.59 | 0.83 | x -0.45 |
| bananaPeel | compost (1) | (2.6, 16.6, 0.2) | 0.62 | 0.87 | x 0 |
| foamBox | trash (2) | (4.6, 17.0, 1.2) | 0.65 | 0.91 | x 0 |

Keep the existing `poseItem` structure (fall with gravity feel from 0.24 to tL, landing bounce and squash, ride with `x = tx + V * (tH - p)`, hop). Changes:
- HOP becomes 0.05. The hop arc peaks 1.6 above the bin rim and enters straight down through the open lid.
- Blob shadow (3.5) on every item, every frame.
- After the hop the item rests inside the bin at a y where its top sits 0.15 above the rim (visible when the lids open at the end).

### 5.5 The Gulp, as pure functions of progress

For each bin, take the items that go into it. For one item with hop start `tH`:

```js
const open  = smooth(p, tH - 0.035, tH - 0.005) * (1 - smooth(p, tH + 0.040, tH + 0.055));
const q     = clamp((p - (tH + 0.055)) / 0.03);               // the snap after closing
const bounce = 0.22 * Math.sin(Math.PI * q) * (1 - q);
let angle = 1.95 * open + bounce;
let squash = 0.06 * Math.sin(Math.PI * q) * (1 - q);
```
A bin with two items takes the max of their angles and squashes. Finale, the lid wave (bin index i):

```js
const w = smooth(p, 0.955 + i * 0.008, 0.985 + i * 0.008);
angle = Math.max(angle, 1.05 * w + 0.12 * Math.sin(Math.PI * w) * (1 - w));
```
So at p = 1 every lid rests ajar at about 1.05 rad and the items are visible. `bin.setLid(angle)`, `bin.setSquash(squash)`. Everything is a function of p, so scrolling back up reverses it exactly.

### 5.6 Idle life in the sky

Add `idleT` (seconds), advanced by the 30 fps idle loop only while p is under 0.28. In `poseItem`, add on top of the scroll pose: `y += 0.25 * sin(idleT * 0.8 + ph) * sway`, `ry += idleT * 0.35 * sway`, `rx += 0.15 * sin(idleT * 0.5 + ph) * sway`, where `sway = 1 - smooth(p, 0.15, 0.30)`. Past 0.30 the pose is a pure function of p again.

### 5.7 Static frame

The static hero draws p = 1 once (lids ajar, items visible). Static camera framing: on tall screens (`h > w * 0.95`), the island fills about 92 percent of the width and sits in the lower 60 percent (`setViewOffset(w, h, 0, -0.16 * h, w, h)`), with the copy above. On wide static screens, keep the current right offset.

---

## 6. The game, as the showpiece

### 6.1 New module `site/assets/js/stage.js`

Move `createStage` out of `game.js` into `stage.js` and rebuild it. It uses `world.js` and `models.js`. `game.js` imports it lazily exactly as it does now (same IntersectionObserver, same fallback to `#fallback-item` if WebGL fails).

API (every method is fire-and-forget and must never throw into game.js; wrap each body in try/catch):

| Method | Does |
| --- | --- |
| `show(modelId)` | Builds the item and drops it onto the turntable from 4 units above: 260 ms, ease-out with a 70 ms squash on landing (`sy 0.88`, `sxz 1.06`). An item still flying from the previous `sort` keeps flying. |
| `sort(binId)` | The current item flies into the bin the player picked and that bin gulps (6.3). Same for every phase and version. |
| `peek(binId or null)` | Hovered or focused bin's lid eases to 0.45 rad; null closes all peeks. |
| `reveal(binId)` | `instant_feedback` practice only: that bin's lid pops to 0.6 rad with one bounce, and a flat white ring (torus radius 1.2, tube 0.05, opacity 0.9) appears on the floor around its base. Both clear on the next `show`. |
| `setActive(bool)` | Starts or stops the render loop. |
| `thumbnails(modelIds)` | Returns a Promise of data URLs (6.7). |

### 6.2 The scene

- Floor: a pad disc (`CylinderGeometry(7, 7, 0.3, 64)`, `pad` material) under a canvas with `alpha: true`, so the CSS sky gradient behind it shows. Bins and turntable get baked AO.
- Four bins (scale 0.8) at `x = [-3.3, -1.1, 1.1, 3.3]`, `z = -1.2`, lids closed.
- Turntable: `CylinderGeometry(0.95, 1.05, 0.22, 48)` cream with a sunflower edge ring, at `(0, 0, 1.4)`. The item sits on it and turns at 0.4 rad/s (not under reduced motion). The turning lets players actually look at the item, which helps both versions equally.
- Item scale: normalize so its largest dimension is 1.6 (1.9 on narrow stages).
- Camera: fov 30, target `(0, 0.9, 0.2)`, position `(0, 3.4, d)` with `d = max(8.5, 4.7 / (tan(fov/2) * aspect))`. When the stage aspect is under 1.3, bin spacing becomes 1.75 and bin scale 0.7 (so it still fits on phones).
- On desktop, size the camera so the four bins' screen centers sit at 12.5, 37.5, 62.5 and 87.5 percent of the canvas width: the HTML bin buttons (4 equal columns) then sit directly under their 3D bins.

### 6.3 The sort animation (the Gulp in the game)

`sort(binId)`:
1. Move the current item to a `flying` list; `current = null`.
2. Flight, 520 ms: quadratic Bezier from the item's position to the picked bin's mouth (`bin.x, rimY + 0.2, bin.z`), control point at `y = max(start.y, end.y) + 2.0`, `t` eased with easeInOutSine. Spin 1.5 turns around a seeded axis. Scale 1 to 0.55 by the end.
3. Lid: opens from flight `t` 0.15 to 0.55 (0 to 1.9 rad), stays open until the item enters, then closes over 180 ms with the 5.5 bounce and body squash.
4. Puff: 6 small white sprites burst from the mouth as the lid shuts (white, never a bin color or a right/wrong color), fade over 300 ms.
5. Remove and dispose the item.

The control and final-round timer (`setTimeout(advance, 220)`) is untouched: the next item drops onto the turntable while the previous one is still flying. That overlap is intended and looks lively.

### 6.4 The only allowed `game.js` hooks

```js
// in answer(), right after the result is pushed and before the version branch:
try { stage && stage.sort(binId); } catch (e) {}
// inside the instant_feedback branch only, next to the existing reveal code:
try { stage && stage.reveal(it.bin); } catch (e) {}
// when building the 4 bin buttons:
btn.addEventListener('pointerenter', () => stage && stage.peek(b.id));
btn.addEventListener('pointerleave', () => stage && stage.peek(null));
btn.addEventListener('focus', () => stage && stage.peek(b.id));
btn.addEventListener('blur', () => stage && stage.peek(null));
```
Plus the results markup changes (6.7) and the stage `setActive` calls in `show()`. Nothing else.

**Per-version check:**

| Moment | control | instant_feedback |
| --- | --- | --- |
| Guide card | shown (content and order unchanged) | not shown |
| Practice pick | item flies into picked bin, bin gulps | same, plus `reveal`: right bin's lid pops and ring, existing HTML reveal and reason |
| Final pick | item flies into picked bin, bin gulps | identical |
| Hover or focus on a bin button | that lid peeks | identical |
| Progress indicator | neutral, no right or wrong | identical |
| Results | score, every answer and why, confetti on pass | identical |

### 6.5 Layout of the play screen

Desktop (1440x900): when play starts, the card is scrolled to `top = nav height + 12px` (adjust the existing scroll offset in `show()` from 84 to 80; this is UI, not flow). Inside the card:
- Top row: phase label ("Practice 3 of 8", existing text) left, progress track right.
- Item name: centered above the stage in Bricolage 800 at `clamp(1.6rem, 2.6vw, 2.3rem)` (moves out of the bottom-left pill; same text node `#item-name`).
- Stage: full card width, height `clamp(240px, calc(100svh - 470px), 440px)`, radius 26px, background `linear-gradient(180deg, #cfe6f4, #e9f1ea 70%, #eef2ea)`.
- The four bin buttons right under the stage, one per column, aligned under their 3D bins.
- `instant_feedback` panel: directly under the buttons, height reserved only in that version (as today). The whole play view must fit in 900px of viewport including the panel.

Mobile (375x812): card padding 16px, mode chip static at the top, stage height `max(240px, 40svh)`, buttons 2x2 at 60px tall, feedback panel in flow under them. Card top scrolls to nav height + 8px so the nav never covers the label.

Progress track: replace the dots with N rounded slots (10px tall, gap 4px). Done slots fill with ink `#13261f`, the current slot is outlined in accent and slightly taller. Never green or red, never per-item correctness, in any version.

### 6.6 Start, guide, bridge, loading

- Start screen: replace the CSS mini belt with polished CSS bins in the new style (squircle body, hinged lid, wheels), lids peeking in a slow 6s staggered loop with negative delays. P2: show the real 3D stage here instead.
- Guide screen (control only): content, examples and order unchanged. Restyle the four entries as small bin cards matching the bins section. Do not add item images or new examples.
- Bridge: same copy. Show it as a centered interstitial: the four CSS bins in a row with lids closing in a wave when the screen appears (once), then the heading, body and button.
- Loading: same copy; replace the spinner with four small bin lids bobbing in sequence.

### 6.7 Results screen

Same copy and same data. New layout:
- Header row: score ring (keep the conic ring, 200px, count-up), verdict, sub line, actions, and the "not counted" note.
- "Every answer, and why": a 2-column grid of 10 tiles (1 column under 720px). Each tile: a 72px thumbnail of the item (P2), number, name, the Right or Missed pill, "Goes in X" pill, "You picked Y" pill when missed, the reason. Tiles stagger in at 60 ms steps.
- Thumbnails (P2): `stage.thumbnails(FINAL.map(i => i.model))` makes one offscreen `WebGLRenderer` (256x256, alpha, `preserveDrawingBuffer: true`), renders each model with the same rig and a fixed 3/4 camera, reads `toDataURL('image/png')`, then `dispose()` and `forceContextLoss()`. Insert the images when the promise resolves; the tiles never wait for them.
- Confetti on pass stays (results only). Upgrade to 40 pieces in the four bin colors plus sunflower, mixed squares and thin strips.

---

## 7. Below the hero, section by section

No two neighbors share a skeleton:

| Section | Skeleton |
| --- | --- |
| Hero | full-bleed 3D, captions left |
| Bins | heading left, one row of four tall objects |
| Game | full-bleed sky band, centered heading, one big stage card |
| Experiment | full-width diagram first, then an asymmetric 2-column row, then a row of three cards |
| FAQ | narrow 2-column: sticky heading left, accordion right |
| Footer | one centered closing band |

**Global background.** Remove the red (`.s3`) and grey (`.s4`) blobs. Keep `.s1` (blue) and `.s2` (green) at alpha 0.07. Add two large soft white cloud shapes (radial gradients) drifting over 120s and 150s with negative delays, plus a paper grain layer: an inline SVG `feTurbulence` data URI at opacity 0.035. Keep `body.paused` pausing.

**Bins.** Keep the copy and the card-as-bin idea. Remove the even-card offset so all four line up with equal heights (`align-items: stretch`; the body grows). Body: squircle-ish radius `10px 10px 30px 30px`, a soft vertical gradient from white to `#f7f9f5`, 4px border in the bin color, two dark wheels peeking under the bottom. Lid: hinge at the back left (`transform-origin: 8% 100%`); on hover or `:focus-within` it opens to -18deg. Entrance: when the section gets `.in`, each lid flips to -26deg and back over 700 ms, staggered 120 ms (the Gulp echo, once). The existing 8s whisper loop stays.

**Game section.** A full-bleed band behind the card: `linear-gradient(180deg, rgba(207,230,244,0) 0, #dcecf4 18%, #e9f1ea 70%, rgba(238,242,234,0))`, so the hero's sky returns around the game. Heading and lede centered as now. The card keeps its four-color top strip.

**Experiment ("This page is running an experiment.")** All copy stays as written in index.html. New structure:
1. Kicker and heading, left.
2. **Fork diagram, full width** (the Flagsmith moment for the video; `aria-hidden` like today): a node "Player presses Start", then a large pill labeled with `sorting_coach` in mono, then two lanes "Guide first" and "Tips as you go", which merge into "Same final round. No help.", then a final node "8 or more out of 10 is a pass". Dots travel along both lanes on a 6.5s whisper loop (existing keyframes, scaled up), in neutral ink and accent, never green and red. At 720px and below the diagram turns vertical.
   - The only new copy: "8 or more out of 10 is a pass". It restates the pass mark already on the page.
3. Row, 7/5 columns: left, the body paragraph and the hypothesis figure; right, the "you" card.
4. **The flag switch** inside the "you" card, above "Your version": a pill track 280x56 with "Guide first" on the left and "Tips as you go" on the right, and a 48px knob. Drive it from the existing `experiment.onChange` listener in `main.js` (main.js may change; experiment.js may not): set `data-variant` on the card from `st.variant` whenever `st.label` is set, exactly when `#version-name` changes today. Pending: knob centered with a dashed outline. Set: the knob slides to that side over 600 ms. Demo mode shows the forced version with the existing chip, as today.
5. Row of three cards: The flag, The events, Where results live (existing `dl` content, unchanged). The "Where results live" text already states the one metric and the simulated traffic; keep it word for word.

**FAQ.** Keep the 2-column sticky layout and copy. Restyle items: 22px radius, a 4px left tab in the panel tint that turns accent when open, and a larger plus icon that rotates 45 degrees when open (transform only).

**Footer.** One centered band on a white panel with a 24px radius inside the wrap: a row of four small CSS bins (lids closed, 36px), then "Rules follow common US curbside programs. Check your local guide." and "Built for Toggle Wars. GitHub repo" (existing copy and link).

---

## 8. Mobile, static hero, reduced motion, accessibility

- **The five gates** in hero.js and style.css stay character for character as they are. They decide static versus scrub, live, as today.
- **Static hero:** the p = 1 frame with lids ajar, framed per 5.7, copy and button above it (existing static copy). The island must fill the space below the copy: no empty band between the button and the scene at 375x812, 375x667 and 768x1024.
- **Reduced motion:** static hero. Game: no turntable spin, no drop-in, no flight (the item disappears and the next one appears), no lid motion, no puff, no confetti (as today), count-up skipped (as today). Bins section lids static. Flag switch jumps without the slide. Flipping reduced motion on mid-session pins everything (existing `pinFinalStates`, extend it to the new pieces) and flipping it off re-arms the hero through `applyHeroMode`.
- **Accessibility:** both canvases stay `aria-hidden` and out of the tab order. The bin buttons stay real buttons with names, keys 1 to 4, and the existing live region text. Peek works on focus, so keyboard users see it too. Right and wrong in the reveal and on results keep their icons and words, never color alone. Focus ring stays accent 3px. Touch targets stay 44px or more.
- **Contrast:** keep the computed values in the style.css header. Any new text sits on white or the canvas in `--ink` or `--ink-2`. Sunflower is never used for text. The item name above the stage is `--ink` on the card white.

---

## 9. Build order

Estimates assume one focused pass. Stop at the end of P1 if time runs short; P1 alone is a large visible jump.

### P1, must (about 14 hours)

1. **world.js rig** (renderer, tone mapping, env, three lights, sky dome, fog, material factory, blob shadow helper) and switch hero.js and the game stage to it. (1.5h)
2. **Bins with hinged lids** (`makeBin` returning lid and squash controls) with label decals, **belt** rebuild, **island**, **cloud sprites** (high clouds and cloud sea). Delete `makeCloud` and the old floor planes. (3h)
3. **Model rebuilds:** plastic bag, foam box, banana peel, napkin, coffee grounds filter. **No-hint color pass** on all 18 items (3.8). (2.5h)
4. **Hero journey:** 640vh, new band ranges, world constants, Catmull-Rom camera, item table, Gulp functions and finale lid wave, idle life, blob shadows, static framing. (2.5h)
5. **stage.js** game scene: bins, turntable, drop-in, `sort` flight and Gulp, `peek`, `reveal`, `setActive`, plus the four `game.js` hooks. (2.5h)
6. **Play screen layout** (fits one viewport at 1440x900 and 375x812), neutral progress track, results grid without thumbnails. (1h)
7. **Experiment section:** fork diagram, flag switch, new rows; global background cleanup. (1h)

### P2, should (about 6 hours)

8. Canvas labels on soda can, steel can, battery, cereal box, chip bag, water bottle. Remaining model polish (4, "Other models").
9. Results thumbnails.
10. Bins section: equal heights, lid hinge, entrance wave.
11. Start, bridge and loading screens restyle; footer band.
12. Island props; adaptive quality steps.

### P3, if time

13. Click or tap a 3D bin to answer (raycast, calls the same `answer(binId)` path as the buttons; identical in both versions).
14. Soft sun glare sprite in the upper right of the sky; subtle belt hum of particles (dust motes, 20 sprites).
15. OG image: render the p = 1 frame at 1200x630 once, save as `assets/og.png` (the DEPLOY STEP comment stays).
16. Note the redesign deploy time in EXPERIMENT.md under Results, so anyone reading the numbers knows when the look changed (same for both versions, but worth stating).

---

## 10. Acceptance checklist

**Experiment safety (all must pass before anything else counts):**
- [ ] `shasum -a 256 site/assets/js/experiment.js site/assets/js/config.js` matches the table in section 0.
- [ ] `git diff` (or a file compare with `review/site-v1/assets/js/game.js`) of game.js shows only: the 4 hooks in 6.4, `stage` import changes, `setActive` calls, the scroll offset, and results markup. Every `experiment.track` line and `setTimeout(advance, reduced() ? 0 : 220)` is byte-identical.
- [ ] With `?coach=control`: guide card appears; during practice no bin other than the picked one moves, no ring, no color change, no panel. Same in the final round.
- [ ] With `?coach=instant_feedback`: no guide; after each practice pick, the reveal panel shows as before, and the right bin's lid pops with the ring. Final round: no reveal of any kind.
- [ ] Pick the wrong bin on purpose in the final round: the item flies into the wrong bin and the screen looks exactly like a right pick.
- [ ] Progress track never shows right or wrong.
- [ ] Network panel in demo mode: no request to Flagsmith, no events. Console `[experiment]` log says skipped.
- [ ] Final-round models: no blue, green, grey or red decoration, no bin symbols, no hint words (screenshot each of the 10).

**Look and motion:**
- [ ] Hero screenshots at p = 0, 0.12, 0.30, 0.40, 0.52, 0.64, 0.80, 0.90, 1.0 at 1440x900 and 1280x800: no caption over anything but sky or cloud; all four bins fully in frame from 0.62 on; no empty band larger than 20 percent of the frame at p = 0 and p = 1.
- [ ] Scroll from 1 back to 0 slowly and fast: every pose, lid and caption reverses exactly; the camera never visibly stops between keyframes.
- [ ] At p = 0 with no scrolling, items keep turning; past 0.3 the loop rests (rAF count drops to 0 when idle).
- [ ] Flick test from scrub-pipeline.md at 120, 240 and 360px steps: every band readable for 5 or more 120px flicks, none skippable at 360px.
- [ ] Caption legibility: hide the glyphs, screenshot, lightest pixel under each band against `--ink` is at least 4.5:1.
- [ ] Game at 1440x900: whole play view including the instant-feedback panel fits without scrolling. At 375x812: label, stage and all four buttons visible together.
- [ ] Hover each bin button: its lid peeks; leave: it closes. Keyboard focus does the same.

**Performance:**
- [ ] Hero scrubbing at 1440x900 on a mid laptop: 55 fps or more (measure with a rAF counter while scrolling), draw calls under 120 (`renderer.info.render.calls`), triangles under 200k.
- [ ] Game stage idle on play screen: 60 fps; loop stopped when the card is off screen or the tab is hidden.

**Mobile, reduced motion, failure:**
- [ ] 375x812, 375x667, 768x1024 portrait, a phone held sideways at 812x375 (touch emulation on): static hero, no empty gap, no sideways scroll, nav never covers the game label.
- [ ] Reduced motion on at load and flipped on mid-session: everything pinned, no loops; flipped off: hero re-arms.
- [ ] Block `cdn.jsdelivr.net`: static hero copy and the plain-card game still work, both versions.
- [ ] Console at desktop and phone sizes: zero errors.

**Copy:**
- [ ] `grep -rn "—" site/` returns nothing. `grep -rniE "leverage|seamless|empower|unlock|robust|actionable|data-driven|solutions|testament|delve|elevate" site/` returns nothing. `grep -rn "landscape" site/` finds only the orientation media queries (code, not copy).
- [ ] DESIGN.md headline copy appears verbatim; the experiment section still says one metric and simulated traffic.

---

## 11. Demo video shot list (for the judges)

1. Hero, top: items turning in the sky (3s).
2. Scroll: drop through the cloud sea onto the island (4s).
3. The Gulp sequence and the final lid wave (5s).
4. With `?coach=instant_feedback` loaded, press Start, then scroll to the experiment section: the flag switch has slid to "Tips as you go"; then the fork diagram (6s).
5. Game: three practice picks in `instant_feedback` (reveal), then the same in `control` (no reveal), side by side if possible (10s).
6. Results grid with confetti, then the Flagsmith experiment view (8s).
