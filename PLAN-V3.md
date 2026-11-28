# Trash or Treasure v3: clipping fix, games hub, 76 items

Spec for the builder. Build in the order in section 7. Numbers are starting values, so tune them by screenshot, but keep the structure and every safety rule. When this plan and REDESIGN.md disagree, this plan wins. REDESIGN.md section 0 still applies except where section 5 here says otherwise.

**Testing rule (repeat of the old one):** open every page with `?coach=control` or `?coach=instant_feedback`, every time, including `play.html`, the new games and `dev/collide.html`. Never press Start in the sorting game without one. `review/site-v2/` is a backup. Do not touch it.

---

## 1. Clipping fix

### 1.1 Root cause (measured from the code)

Bin geometry (`models.js`, unscaled): rim top `RIM_TOP = 1.825`. The lid hinge is at bin-local `(0, 1.825, -0.84)`, at the back. The lid panel runs forward from the hinge for `L = 1.80` (slab plus front tab) and is about 0.17 thick. `setLid(a)` turns it by `-a` about x, so a point `zL` along the lid goes to `y = zL sin a`, `z = zL cos a`. At `a = π/2` the lid stands straight up and its top is at y ≈ 3.75. At `a = 1.95` it leans back, with its top at y ≈ 3.56.

Four separate bugs make items pass through lids and walls:

1. **The hero hop goes through the open lid.** The belt is behind the bins (belt z = -0.9, bins z = 1.7, hinge at world z 0.86). An open lid at 1.95 rad fills world z 0.20 to 0.86 up to y 3.56. The hop (`hero.js poseItem`, `p > s.tH`) peaks at `RIM_Y + 1.75 = 3.57` for the item's **centre**. The item crosses the lid's z band at about h = 0.39, right at that peak, so its lower half (0.4 to 0.6 units) cuts through the lid. That is the battery in screenshot 1.
2. **The finale rest pose sits under a lid that is over the opening.** The finale opens all lids to `1.08` rad (62°). At that angle the lid leans forward, over the opening (tip at bin-local z 0.0, y 3.3). At the same moment the items rise to `RIM_Y + peek` (0.74 to 0.80 above the rim). The lid's underside at z -0.5 is only about 0.63 above the rim, so every peeking item pokes through its lid.
3. **The lid closes on a falling item.** The lid starts closing at `tH + 0.040`, but the item only reaches `yLow` at `tH + 0.042`. For about 0.004 of progress the closing lid sweeps through the item's top.
4. **Nothing checks fit.** Bin scales (`sc[2]`), slots and rest heights were set by eye. The plastic bag (`peek 0.78` measured to its handle tips) shows only its handles. Two items share the drop-off bin with no rule against overlapping. In the game stage (`stage.js` flights), the Bezier ends at `rim + 0.2` coming in diagonally from the front. The item's half height there is about 0.4, so its bottom clips the front rim. Then it vanishes in mid-air inside the bin at t = 0.64.

### 1.2 One shared drop path: new module `site/assets/js/flight.js`

This module is pure: no DOM, no renderer, no scene. Hero, game stage, Belt Rush and the checker all use it, so every item that goes into a bin moves the same way.

```js
export const RIM_TOP = 1.825;           // bin-local, unscaled
export const LID_OPEN = 1.95;           // rad. Fully open means the lid leans back behind the opening
export const SAFE = { hx: 0.70, hz: 0.56, floor: 0.16, under: 0.08 }; // usable inside box, bin-local unscaled
export function lidTopAt(a)             // highest bin-local y of the lid at angle a (from the lid's local Box3 corners)
export const LID_TOP                    // max of lidTopAt over a in [0, LID_OPEN], sampled 48 times (about 3.75 to 3.8)
export function fitScale(half, s, slot) // largest scale so the item's half extents fit: min(slot.hx*s/half.x, SAFE.hz*s/half.z, (RIM_TOP-SAFE.under-SAFE.floor)*s/(2*half.y))*0.92
export function planDrop({ from, bin, slot, half, radius, behind, restLift = 0 })
  // from: Vector3 item centre at u = 0
  // bin: { pos: Vector3, s: scale, rotY }
  // slot: { x, z, hx } bin-local, unscaled
  // half: half extents of the item at its rest orientation and final scale
  // radius: half the diagonal of the item's box at final scale (any orientation)
  // behind: true when the item starts behind the hinge line (hero, Belt Rush)
  // returns { at(u) -> { pos, tumble (0..1, 0 = rest orientation), scaleK (0..1) }, H, R }
```

Path in `u` from 0 to 1:
- **R (rest):** bin-local `(slot.x, SAFE.floor + half.y + restLift, slot.z)`, converted to world. The item top must sit at or below `s*(RIM_TOP - SAFE.under)`.
- **H (hover):** directly above R. If `behind`, the bin-local y is `LID_TOP + radius/s + 0.15`. Otherwise it is `RIM_TOP + half.y/s + 0.30`.
- **Travel, u 0 to 0.60:** a cubic Bezier from `from` to H with `C1 = (from.x, max(from.y, H.y) + 0.5, from.z)` and `C2 = H + (0, 0.5, 0)`, eased with inOutSine. It rises first, crosses high, then arrives at H from straight above.
- **Drop, u 0.60 to 0.92:** straight down from H to R, ease-in (`q*q`). No rotation in this phase, so the footprint stays inside the opening.
- **Settle, u 0.92 to 1:** a bob of 0.03 at most, which must stay inside the bin.
- **Tumble:** spins only while u < 0.45, and is blended back to the rest orientation by u = 0.55.
- **Scale:** goes from the start scale to the fit scale by u = 0.50, then stays fixed.

**Lid choreography (every scene):**
- The lid must be fully open (angle ≥ `LID_OPEN - 0.02`) before the item's horizontal footprint first overlaps the lid's swept footprint.
- It stays open through the whole drop.
- It starts closing only after the drop is done and the item's top is ≤ `s*(RIM_TOP - SAFE.under)`, plus a margin of 0.004 progress (hero) or 0.02 s (games).
- The squash and bounce come after it closes, as now.

### 1.3 Hero changes (`hero.js`; move the pose maths into `hero-motion.js`)

Move `SPEC`, the constants, `poseItem` and `poseBins` into a pure module `hero-motion.js` that exports `poseItem(it, p, { intro, idleT })` and `binAngles(p) -> [a0..a3]`. `hero.js` imports them. The checker imports them too. Nothing changes before `p = s.tH`.

- **Hop:** `u = clamp((p - s.tH) / HOP)`, with `HOP = 0.05`, using `planDrop({ behind: true })`. The bin scale `s` is 1.
- **Slots and fit, bin-local:**
  - Recycle: can at slot x 0.
  - Compost: banana at x 0.
  - Trash: foam box at x 0.
  - Drop-off: bag at x +0.22 (hx 0.46) and battery at x -0.50 (hx 0.18).
  - The in-bin scale is `min(design sc[2], fitScale(...))`. Expect the battery at about 0.95 and the bag at about 0.70.
- **Lids:**
  - Opening runs from `smooth(p, tH-0.035, tH-0.008)` to `LID_OPEN`.
  - Closing runs over `[tH+HOP+0.004, tH+HOP+0.019]`, then the bounce.
  - When two items share a bin, take the max of their angles, so the drop-off lid stays open across the bag and the battery and closes after the battery.
- **Finale:**
  - Lids open in a wave to `LID_OPEN`, not 1.08, over `p ∈ [0.925 + 0.005i, 0.95 + 0.005i]`, and stay fully open at p = 1. Open lids lean back and become a backdrop that shows the dark underside. Nothing is above the openings.
  - Each bin's items then rise to a **peek pose** over `p ∈ [0.955 + 0.005i, 0.98 + 0.005i]`. In the peek pose the item top is at `RIM_TOP + PEEK`, with `PEEK` = can 0.40, bag 0.36 (measured to the bag **body** top, not the handles), battery 0.38, banana 0.34, foam 0.28. The item bottom must stay ≤ `RIM_TOP - 0.15`, so lower PEEK if it doesn't.
  - The rise for bin i must start after that bin's last drop has reached u ≥ 0.92. Check this with the numbers.
- **Plastic bag at rest:** turn it so its body faces the camera and tilts about 0.45 rad toward it. The bag body should fill most of the opening width, with the handles a short loop above. Accept it when the p = 1 frame clearly reads as a bag. Tune `inBin` by screenshot.
- **Static frame:** in `frameStatic`, raise the MUST box top from 3.25 to 3.8 so the open lids are never cut off.
- Reverse scroll comes for free, because everything is a pure function of p. The checker still samples densely.

### 1.4 Game stage changes (`stage.js`)

- Flights use `planDrop({ behind: false })` with the bin scale `view.binS`, slot x 0 (hx `SAFE.hx`), and the item's measured half extents at rest × `fitScale` (capped at 0.55 of display size). Total flight time stays 1.0 s:
  - travel 0 to 0.50 s
  - drop 0.50 to 0.66 s
  - lid open over 0.05 to 0.28 s
  - lid close over 0.68 to 0.84 s
  - puff and squash at 0.84 s
  - the item is removed at 0.84 s, when the lid is shut. It stays visible inside the bin until then, with no mid-air vanish.
- **Game timing is untouched.** `setTimeout(advance, reduced() ? 0 : 220)` and everything in `game.js` stay as they are. The flight runs alongside, as today.
- Export a pure `layoutFor(w, h, mode)` that returns `{ narrow, binS, bins: [{ x, z, rotY }], turnZ, itemSize }`. Have `layout()` use it, so the checker can reproduce both layouts without a canvas.
- Add `createStage(canvas, opts)` options with defaults that match today: `{ card, startArt: true, pickable: true }`. Also add `ask(binId)`, which shows the sunflower ring plus a 0.45 peek, for Bin or Not. Sorting game behaviour must stay pixel-identical.
- Kit models need display poses. Use `POSE[id] || MODEL_POSE[id] || {}` (`MODEL_POSE` is exported from models.js).

### 1.5 Automated collision check (must report zero)

New dev page `site/dev/collide.html` plus `site/dev/collide.js`. No page links to them. They import `world.js`, `models.js`, `flight.js`, `hero-motion.js`, `stage.js` (only `layoutFor`) and `rush-layout.js`. The page builds the real meshes off-screen with no rendering, poses them, and tests them. Results are written to `window.__collide = { pass, frames, tests, failures: [...] }` and shown in a `<pre>`. Open it as `dev/collide.html?coach=control`.

Tests at every sampled frame, with penetration tolerance 0.005 world units:
1. **Item vs lid.** Take the item's world vertices (merged geometry, at most 3000 per item by stride) into each lid's local frame, and test them against the lid's local Box3 grown by 0.01. Then run the reverse: the 8 lid box corners into the item's local frame, against the item's local Box3 shrunk 8%.
2. **Item vs bin wall, rim and floor.** In bin-body local space (squash included), let `k = lerp(taper, 1, clamp(y/h))` and `r = ((|x|/(0.95k))^5 + (|z|/(0.8k))^5)^(1/5)`. A vertex with `0.90 ≤ r ≤ 1.06` and `0 ≤ y ≤ 1.90` is a hit. So is a vertex with `r < 0.94` and `y < 0.15`.
3. **Item vs item.** For every pair in the scene, test vertices of A against B's local Box3 shrunk 8%, and the reverse.
4. **Item vs belt** (hero and Belt Rush). A vertex below the belt top by more than 0.01 while inside the belt's footprint is a hit.
5. **Item vs anything after removal.** None: a removed item is skipped.

Sampling:
- **Hero:** p from 0.70 to 1.0 in steps of 0.0005, and from 0 to 0.70 in steps of 0.005, with intro 1 and idleT in {0, 7.3}.
- **Game stage:** every one of the 76 models × 4 bins × layouts `{1440×560 wide, 375×300 narrow}` × t from 0 to 1 in steps of 1/240. To test the worst case, set the other three lids to 0.8 (peek plus reveal) while the target bin flies.
- **Belt Rush:** every model × 4 bins × t steps of 1/240, from the frontmost belt position and from the spawn end.

Each failure is reported as `{ scene, item, obstacle: 'lid:dropoff' | 'wall:trash' | 'item:batteryAA' | 'belt', p or t, depth }`. The build is done only when `failures.length === 0`. Paste the summary line (`PASS frames=… tests=…`) into the build notes.

---

## 2. Pages and files

**Decision: separate HTML files, one per game.** This is the simplest and safest choice. Each page has its own small module graph, so only `sort.html` can ever load `experiment.js`, and a bug in a new game can't touch the experiment.

```
site/index.html      hero, FAQ, footer                      -> assets/js/main.js (no experiment import)
site/play.html       games hub                              -> assets/js/hub.js
site/sort.html       "Can you sort it?" (the experiment)    -> assets/js/sort.js -> game.js -> experiment.js
site/binornot.html   Bin or Not                             -> assets/js/binornot.js
site/odd.html        Odd One Out                            -> assets/js/odd.js
site/rush.html       Belt Rush                              -> assets/js/rush.js
site/dev/collide.html                                       -> dev/collide.js
```

New shared modules (none of them imports experiment.js, config.js or game.js):
- `items.js`: the pool, BINS, `drawRound()`, helpers `byId` and `sample`.
- `kit.js`: parametric model archetypes.
- `links.js`: carries the query string.
- `arcade.js`: shared shell for the new games (screens, HUD, best score, toast, results list, countdown, keys).
- `thumbs.js`: the thumbnail renderer, moved out of stage.js. `stage.thumbnails` now calls it.
- `flight.js`, `hero-motion.js`, `rush-layout.js`, `rush-stage.js`.

**index.html:**
- Delete the bins section, the game section and the experiment section, along with their nav links.
- Nav: brand (`index.html`), `Games` (`play.html`), `FAQ` (`#faq`), and a `Play` button (`play.html`).
- Hero CTA `Play the sorting game` (both band 4 and static copy) goes to `play.html`. The hero copy stays verbatim.
- FAQ follows the hero directly. The footer stays, plus an `All games` link.
- `main.js` keeps the reveals, FAQ, lazy hero and nav observer (ids `hero`, `faq`). It loses `initGame`, the experiment readout and the `.bins/.game/.exp` observers.
- Meta description and og:description: `Quick games that teach which bin each item belongs in: Recycle, Compost, Trash or Drop-off.`
- Delete the dead CSS for `.bins`, `.exp`, `.fork` and `.you` in P3. It is harmless until then.

**sort.html:** the old `#game` section moved as-is, with the same markup ids, so `game.js` works untouched. `sort.js` does three things: `initGame()`, the mode chip via `experiment.onChange` (only the chip lines from the old main.js), and `carryLinks()`. On the results screen, replace `<a class="link" href="#experiment">See the experiment</a>` with `<a class="link" href="play.html">More games</a>`.

---

## 3. The four games

All four share the same rules:
- The world is the Sorting Yard.
- Pages share the nav, a `← All games` back chip and a title row.
- The game card is `.game-card` with the four-colour top stripe.
- Touch targets are at least 44 px.
- Keys always work.
- Under reduced motion, nothing moves except state changes.
- Best scores are local only, under localStorage keys `tot_best_sort`, `tot_best_binornot`, `tot_best_odd` and `tot_best_rush`, wrapped in try/catch.

The new games may show right and wrong freely. They are not the experiment.

### 3.1 Can you sort it? (`sort.html`, the experiment, unchanged play)
Rules, screens, controls, guide, reveal, bridge and results are exactly as today (`game.js`). Only two things are new:
- The items come from `drawRound()` (section 5.2).
- At the end of `renderResults`, add one display-only line: `try { localStorage best = max(best, score) } catch {}`.

The hub shows `Your best: N out of 10`.

### 3.2 Bin or Not (`binornot.html`, P1)
- **Rules:** 45 seconds. One item and one bin each turn. Answer whether the item goes in that bin. Half the turns ask about the item's own bin, chosen at random with p = 0.5. The rest ask about another bin, chosen at random. No item repeats in a run.
- **Screens:**
  - start: title, 3 rule lines, best, `Start`
  - countdown: 3, 2, 1, Go (0.6 s each; under reduced motion, only `Go` for 0.6 s)
  - play
  - results
- **Play layout:**
  - HUD row: score chip, a timer bar (sunflower, shrinking) with mono `0:45`, best chip.
  - The stage canvas uses `createStage(canvas, { startArt: false, pickable: false })`, with `show(item.model)` and `ask(binId)`.
  - Above the stage: the item name, then `Does it go in`, then a big pill `{Bin}?` (bin colour background, white text, bin icon). This is fine because the pill names the bin being asked about, not the answer.
  - Under the stage: two large buttons, `No` (left, ink outline) and `Yes` (right, accent).
- **Controls:** buttons, ← or N for No, → or Y for Yes. A horizontal swipe of 60 px or more on the stage also answers (left is No, right is Yes).
- **Feedback:**
  - Right: `Right!` toast, `stage.sort(item.bin)` (the item flies to its real bin), and the next turn after 300 ms.
  - Wrong: `Not quite. It goes in {Bin}.` plus the reason, and the item flies to its real bin. The timer pauses while the toast shows (1600 ms), so reading is free.
  - Streak chip `{n} in a row` from 3 up.
- **Scoring:** one point per right answer.
- **End:** `Time!`, a score ring with n (no max), `You got {n} right in 45 seconds.`, a `New best!` chip or `Your best: {b}`, then `Ones to remember` (up to 6 misses, each a tile with a thumbnail, name, `Goes in {Bin}` pill and reason, reusing `.answers` tile CSS), then `Play again` and `All games`.
- **Reuse:** stage.js, items.js, thumbs.js, arcade.js, results CSS.

### 3.3 Odd One Out (`odd.html`, P2)
- **Rules:** 8 rounds, no timer. Each round shows four items. Three go in the same bin and one does not. Tap the odd one.
- **Round build:**
  - Over the 8 rounds, the majority bin runs through each bin twice, in shuffled order.
  - Pick 3 majority items with different `family` values and 1 item from another random bin.
  - Shuffle the positions. No item repeats in a run.
- **Screens:** start, play, results.
- **Play:** the prompt `Which one doesn't belong with the others?`. Four cards (desktop: a row of 4; up to 720 px: a 2×2 grid). Each card has a square thumbnail on a sky-tint well, the item name, and a key hint 1 to 4.
- **Controls:** tap, keys 1 to 4, Enter or the `Next` button to continue.
- **After a pick:** every card flips (rotateY 180°, 380 ms; instant under reduced motion) to show its bin pill. The odd card gets an `Odd one out` sunflower tag.
  - Right: `Yes. The others all go in {Bin}.`
  - Wrong: `Not this time. The odd one is the {item name}.`
  - Then the odd item's reason, then `Next` (on the last round, `See my score`).
- **Scoring:** one point per right round, out of 8.
- **End:** `{n} out of 8.`
  - Sub, if n = 8: `Perfect round.`
  - Sub, otherwise: `Here is what tripped you up.`
  - Then the best chip, `Ones to remember` (the missed odd items), `Play again` and `All games`.
- **Reuse:** thumbs.js (render the next round while the current one is shown), items.js, arcade.js. No live 3D. If WebGL fails, show cards with the name only and a neutral cream well.

### 3.4 Belt Rush (`rush.html`, P2)
- **Rules:** items ride the belt from left to right. Sort the front item before it falls off the end. A wrong bin or a fall-off costs a heart. You have 3 hearts, and the belt gets faster.
- **Scene** (`rush-stage.js`, layout constants in `rush-layout.js`):
  - Island, `makeBelt({ length: 9, legHeight: 1.6 })` at z -0.9, four bins in a row in front at z 1.5 and x `[-3.3, -1.1, 1.1, 3.3]`, scale 1, and the light rig from world.js.
  - Camera: front, high, three-quarter. Wide: fov 34, pos (1, 7.5, 14), target (0, 1.2, 0.4). Narrow (aspect < 1.1): pull back to fit all four bins.
- **Flow:**
  - Spawn at x -4.4.
  - Speed starts at 0.9 units/s and rises by 0.04 after each right sort, up to 2.2.
  - Spawn interval starts at 2.4 s and drops by 0.05 per right sort, down to 1.1 s.
  - The front item (the one closest to the end) gets a sunflower ring decal under it, and the HUD shows `Next up: {name}`.
- **Pick:** bin buttons (4-column row under the canvas, same `.pick` style as the sorting game), keys 1 to 4, or a tap on a 3D bin. The front item leaves the belt along `planDrop({ behind: true })` into the **picked** bin (0.7 s, same lid choreography).
  - Right: `+1` float over the bin and a gulp.
  - Wrong: lose a heart. Toast `Not quite. It goes in {Bin}.` plus the reason, and the belt pauses for 1.6 s.
- **Fall-off:** an item reaching x 4.6 tips over the end (rotates 1.2 rad and falls to y 0 in 0.5 s, then is removed). Lose a heart and show the toast `Missed: {name}. It goes in {Bin}.` (belt pauses 1.6 s).
- **HUD:** score, hearts (three heart-shaped SVGs in charcoal, empty when lost; screen reader text `{n} hearts left`), best.
- **End:** when hearts reach 0, show `Belt stopped.`, the score ring, `You sorted {n} right.`, `Longest streak: {s}`, the best chip, `Ones to remember`, `Play again` and `All games`.
- **Reduced motion:** the belt does not scroll. One item sits at the pickup spot with a static mono countdown `5` to `1` (1 s steps). There are no flights: the item disappears and the next appears.
- **Reuse:** makeBelt, makeBin, makeIsland, world rig, flight.js, MODELS, items.js, arcade.js.

---

## 4. Items (76) and models

### 4.1 Data shape (`items.js`)
```js
{ id, name, bin, why, level: 'easy'|'tricky', family, guide: bool, model }
```
`model` is a key in `MODELS`:
- For the 18 hand-built items, the key is their existing name, which already equals the id.
- For kit items, `MODELS[id] = () => mergeStatic(kit[recipe[0]](recipe[1]))`, with `MODEL_POSE[id] = recipe[2]` (`{ tilt, size, stand }` for the stage display).

The 16 items whose names appear on the guide card (first three examples per bin) get `guide: true`. They are marked `G` below.

### 4.2 No-hint rules for kit models (same as REDESIGN 3.8, plus three)
1. Decoration uses only the ITEM palette (sunflower, tangerine, berry, lilac, cream, kraft, charcoal). Kit functions take palette keys, never hex.
2. Natural colours are allowed, but no item material may be within OKLab distance 0.10 of a bin token (`#1f5eff #2e9a4f #5b636b #e2463a`). `dev/collide.html` also runs this colour audit over every item material and lists offenders.
3. No bin words, arrows, leaves, resin codes or `eco`. The invented label words used below are the only words allowed.
4. Nothing on a model may say where it goes. Bin information lives only in the data.

### 4.3 Archetypes (`kit.js`, low poly, rounded, reuse `rbox`, `lathe`, `softBox`, `deform`, `labelTexture` and `M` from models.js and world.js)
- `can{metal, r, h, label:{bg, band, word}}`
- `bottle{shape: water|soda|wine|jug|squeeze, mat: pet|hdpe|glass, tint, cap, label, handle}`
- `jar{mat, tint, lid, label}`
- `box{w, h, d, mat: kraft|board, print:{bg, stripe, word}, open}`
- `sheet{w, d, color, print: columns|photo|lines|window|receiptLines|plain, fold, curl, crumple}`
- `tube{r, h, color}`
- `film{kind: sack|zip|mailer|pillows|wrap, tint, opacity, print}` (deformed plane or cylinder, transmission-free translucent)
- `pouch{kind: twist|drink, color, print, word}`
- `cup{kind: mug|pod|filter, color}`
- `food{kind, color, accent}` with kinds peel, shells, crust, cob, rind, pit, tops, peels, leaves, flowers, pumpkin, skins
- `device{kind: laptop|tablet|buds|cable|bank|vape, body}`
- `battery{kind: 9v|coin}`
- `bulb{kind: tube|globe}`
- `stick{kind: straw|fork|brush, color}`
- `misc{kind: toothpaste|diaper|shards|gum|sponge|lights}`

Each archetype is about 20 to 60 lines. Each model is 600 triangles or fewer, except lights and pillows (1500).

### 4.4 The pool

Bins: R Recycle, C Compost ("if your area collects it"), T Trash, D Drop-off. Level: e easy, t tricky. In the Model column, `hand` means the existing model. Reasons are final copy.

| id | Name | Bin | Lv | Family | Reason | Model |
|---|---|---|---|---|---|---|
| sodaCan G | Aluminum soda can | R | e | can | Empty it and toss it in. Aluminum recycles again and again. | hand |
| steelCan G | Steel soup can | R | e | can | Steel cans recycle just like aluminum. Empty and rinse it. | hand |
| glassJar G | Glass jar | R | e | glass | Empty and rinse it. The lid can go in too in most towns. | hand |
| cardboardBox G | Flattened cardboard box | R | e | box | Flatten it and keep it dry. | hand |
| cerealBox G | Cereal box | R | e | box | Paperboard recycles. Flatten it and keep it dry. | hand |
| waterBottle | Empty plastic water bottle | R | e | bottle | Empty plastic bottles are accepted almost everywhere. | hand |
| sodaBottle | Big plastic soda bottle | R | e | bottle | Plastic drink bottles are taken almost everywhere. Empty it first. | bottle{soda, pet, clear, cap tangerine, label cream band berry "POP"} |
| milkJug | Plastic milk jug | R | e | jug | Almost every curbside program takes milk jugs. Give it a quick rinse. | bottle{jug, hdpe cream translucent, cap sunflower, handle} |
| detergentJug | Laundry detergent jug | R | e | jug | Sturdy plastic jugs are taken in most curbside programs. Empty it first. | bottle{jug, hdpe tangerine, cap charcoal, label cream "SUDS", handle} |
| shampooBottle | Empty shampoo bottle | R | t | bottle | Bathroom bottles recycle too, and they are easy to forget. Empty it first. | bottle{squeeze, hdpe lilac, flip cap cream, word "SILK"} |
| wineBottle | Glass wine bottle | R | e | glass | Glass bottles recycle in most curbside programs. Empty it first. | bottle{wine, glass amber #8a5a2b, label cream "CASA"} |
| sauceJar | Glass pasta sauce jar | R | e | glass | Scrape it out and rinse it. Glass jars recycle in most towns. | jar{glass clear, lid sunflower, label tangerine "ROSSO"} |
| newspaper | Newspaper | R | e | paper | Clean, dry paper recycles. | sheet{folded, newsprint #ece6d6, columns charcoal, masthead "THE DAILY", tilt .55} |
| magazine | Glossy magazine | R | t | paper | Shiny paper still recycles in most curbside programs. | sheet{photo cover berry, title sunflower "GLOW", thickness .06, tilt .55} |
| officePaper | Sheet of printer paper | R | e | paper | Clean office paper recycles. Keep it dry. | sheet{plain cream-white, faint charcoal lines, slight curl, tilt .6} |
| windowEnvelope | Envelope with a plastic window | R | t | paper | Most programs take envelopes with small windows. The plastic is screened out later. | sheet{window, kraft, clear window, tilt .55} |
| paperBag | Brown paper grocery bag | R | e | bag-paper | Clean paper bags recycle with paper and cardboard. | box{kraft, open top, gusset folds, handles none} |
| shoeBox | Shoebox | R | e | box | Paperboard boxes recycle. Flatten it if you can. | box{board, body kraft, lid tangerine "STRIDE"} |
| tpTube | Toilet paper tube | R | t | tube | It is plain cardboard, so it recycles with paper. | tube{r .2 h .55 kraft, spiral seam} |
| coffeeCan | Metal coffee can | R | e | can | Metal cans recycle. Empty it first. | can{steel, r .45 h .8, label charcoal band sunflower "BEANS"} |
| bananaPeel G | Banana peel | C | e | peel | Food scraps belong in compost. | hand |
| appleCore G | Apple core | C | e | core | Food scraps belong in compost. | hand |
| coffeeGrounds G | Coffee grounds | C | e | grounds | Coffee grounds are food scraps, so they go in compost. | hand |
| napkin G | Used paper napkin | C | t | dirtyPaper | Dirty paper can't be recycled, but it can be composted. | hand |
| orangePeel | Orange peel | C | e | peel | Fruit peels are food scraps, so they go in compost. | food{peel, tangerine, pith cream, curled spiral} |
| eggshells | Eggshells | C | t | shells | Eggshells are food scraps. They break down in compost. | food{shells, cream and kraft, 3 cracked half domes} |
| breadCrust | Stale bread crust | C | e | bread | Bread is food, so compost programs that collect food take it. | food{crust, kraft crust, cream crumb, bent rounded slab} |
| cornCob | Corn cob | C | e | cob | Cobs are food scraps. They break down in compost. | food{cob, pale yellow #e9d48a, kernel bumps, kraft husk strip} |
| melonRind | Cantaloupe rind | C | e | rind | Melon rinds are food scraps, so they go in compost. | food{rind, netted #d9b77a outside, tangerine flesh edge} |
| avocadoPit | Avocado skin and pit | C | t | pit | The hard pit is food scraps too. It breaks down in compost, just slowly. | food{pit, skin #3d4a24 half shell, pit kraft-brown sphere} |
| carrotTops | Carrot tops | C | e | greens | Vegetable scraps go in compost. | food{tops, stub tangerine, fronds #8db536} |
| potatoPeels | Potato peels | C | e | peel | Vegetable peels are food scraps, so they go in compost. | food{peels, kraft outside, cream inside, 4 curls} |
| paperTowel | Used paper towel | C | t | dirtyPaper | Dirty paper towels can't be recycled, but they can be composted. | sheet{crumple .8, white, kraft stain} |
| coffeeFilter | Coffee filter with grounds | C | t | grounds | Paper filters and grounds both break down. Compost them together. | cup{filter, pleated cream cone, dark grounds #4a3324} |
| leaves | Pile of fallen leaves | C | t | yard | Leaves are yard waste. Areas that collect compost usually take them. | food{leaves, 7 leaves tangerine sunflower kraft} |
| cutFlowers | Wilted flowers | C | t | yard | Old flowers are plant scraps. Take off any rubber band or plastic first. | food{flowers, stems #8db536, heads lilac and sunflower, drooping} |
| pumpkin | Old pumpkin | C | e | squash | Pumpkins are food scraps, so they go in compost. | food{pumpkin, tangerine ribbed, kraft stem, slight sag} |
| onionSkins | Onion skins | C | e | skins | Onion skins are food scraps. They break down in compost. | food{skins, papery kraft-gold curls} |
| foamBox G | Foam takeout box | T | t | foam | Most curbside programs can't take foam. | hand |
| chipBag G | Chip bag | T | t | snackBag | The shiny lining is mixed material, so most curbside programs cannot recycle it. | hand |
| paperCup G | Paper coffee cup | T | t | cup | The plastic lining inside keeps most curbside programs from recycling it. | hand |
| candyWrapper | Candy wrapper | T | e | snackBag | Wrappers are mixed materials that curbside programs can't recycle. | pouch{twist, berry, sunflower dots, "CHEWY"} |
| straw | Plastic straw | T | t | smallPlastic | Straws are too small and light for sorting machines. | stick{straw, cream with tangerine stripe, bendy neck} |
| plasticFork | Plastic fork | T | t | smallPlastic | Most curbside programs don't take plastic utensils. They are too small to sort. | stick{fork, cream} |
| toothpasteTube | Toothpaste tube | T | t | tube-mixed | Most tubes are layers of mixed materials that curbside programs can't recycle. | misc{toothpaste, cream, lilac band "MINT", crimped end} |
| toothbrush | Old toothbrush | T | e | smallPlastic | Plastic with bristles can't be recycled curbside. | stick{brush, lilac handle, cream bristles} |
| diaper | Used diaper | T | e | hygiene | Diapers go in the trash. Never in recycling or compost. | misc{diaper, cream soft fold, sunflower tabs} |
| brokenGlass | Broken drinking glass | T | t | brokenGlass | Drinking glass is not the same as jar glass, and broken pieces hurt sorters. Wrap it and trash it. | misc{shards, clear glass, 5 shards, tilt .4} |
| ceramicMug | Chipped ceramic mug | T | t | ceramic | Ceramic is not glass, so curbside programs can't recycle it. | cup{mug, tangerine glaze, cream inside, chip notch} |
| receipt | Shiny paper receipt | T | t | receipt | Most receipts are coated paper that recycling programs don't want. | sheet{receiptLines, cream, long, curl .7} |
| coffeePod | Plastic coffee pod | T | t | pod | Pods are small and made of mixed parts, so most curbside programs can't take them. | cup{pod, charcoal, silver foil top} |
| clingWrap | Used plastic cling wrap | T | t | wrap | Stretchy food wrap is too dirty and clingy to recycle. | film{wrap, clear, crumpled ball} |
| juicePouch | Juice pouch with a straw | T | t | pouch | Pouches are layers of plastic and foil. Most programs can't recycle them. | pouch{drink, tangerine, cream straw, "SIP"} |
| gum | Chewed gum | T | e | gum | Gum doesn't break down. Wrap it in paper and put it in the trash. | misc{gum, berry-pink #e58fb8 blob on kraft paper scrap} |
| sponge | Old kitchen sponge | T | e | sponge | Kitchen sponges can't be recycled curbside. | misc{sponge, sunflower body, charcoal scrub layer} |
| incandescent | Old incandescent light bulb | T | t | bulb-old | Old-style bulbs have no mercury, and curbside programs can't recycle them. | bulb{globe, clear glass, brass base, filament} |
| batteryAA G | AA battery | D | t | battery | Batteries can spark fires in garbage trucks. Take them to a drop-off. | hand |
| plasticBag G | Plastic grocery bag | D | t | film | Bags tangle sorting machines. Take them back to a store drop-off bin. | hand |
| bubbleWrap G | Bubble wrap | D | t | film | It is a plastic film, like grocery bags. Take it to a store drop-off bin. | hand |
| phone G | Old phone | D | e | device | Phones hold a battery and metals worth recovering. Take it to an electronics drop-off. | hand |
| cflBulb | Twisty CFL light bulb | D | t | bulb-mercury | CFL bulbs contain a little mercury. Take them to a store or special collection drop-off. | hand |
| battery9v | 9-volt battery | D | e | battery | Its ends can touch metal and spark. Tape the ends and take it to a battery drop-off. | battery{9v, charcoal, sunflower band "9V"} |
| coinBattery | Coin battery | D | t | battery | Coin batteries are a fire risk and dangerous for kids. Take them to a battery drop-off. | battery{coin, steel, "3V", tilt .5} |
| powerBank | Phone power bank | D | t | lithium | It holds a lithium battery that can start fires in trucks. Take it to a battery drop-off. | device{bank, lilac, cream port strip} |
| laptop | Old laptop | D | e | device | Laptops hold a battery and metals worth recovering. Take it to an electronics drop-off. | device{laptop, aluminum, half open 100°, charcoal screen} |
| tablet | Old tablet | D | e | device | Tablets hold a battery and metals worth recovering. Take it to an electronics drop-off. | device{tablet, charcoal, cream bezel, stand} |
| earbuds | Wired earbuds | D | t | cord | They are small electronics. Take them to an electronics drop-off. | device{buds, cream, curled cable} |
| chargerCable | Phone charger cable | D | t | cord | Cords tangle sorting machines. Electronics drop-offs take them. | device{cable, cream coil, charcoal plug} |
| vape | Disposable vape | D | t | lithium | Vapes hold a lithium battery that can start fires. Take it to a battery or hazardous waste drop-off. | device{vape, berry body, tangerine tip} |
| breadBag | Empty bread bag | D | t | film | Clean, dry plastic bags go to a store drop-off bin, not curbside. | film{sack, clear, sunflower print "LOAF", twist tie kraft} |
| zipBag | Clean zip-top bag | D | t | film | Clean plastic bags go to a store drop-off bin, not curbside. | film{zip, clear, lilac zip strip, tilt .5} |
| airPillows | Air pillows from a package | D | t | film | Pop them first. They are plastic film, so take them to a store drop-off bin. | film{pillows, clear, row of 4 puffy cells} |
| mailer | All-plastic shipping mailer | D | t | film | It is plastic film. Peel off the label and take it to a store drop-off bin. | film{mailer, cream, charcoal label patch, tilt .55} |
| fluorescentTube | Long fluorescent tube | D | e | bulb-mercury | Fluorescent tubes contain a little mercury. Take them to a store or special collection drop-off. | bulb{tube, cream glass, metal end caps, length 2.2} |
| stringLights | String of holiday lights | D | t | cord | Light strings tangle sorting machines. Many stores and scrap yards collect them. | misc{lights, charcoal wire, bulbs in palette colours} |
| motorOil | Jug of used motor oil | D | e | hazard | Used oil is hazardous. Auto parts stores and special collection take it. | bottle{jug, hdpe sunflower, cap charcoal, handle, tall neck} |

Counts: R 20 (4 tricky not on the guide), C 18 (6), T 18 (10), D 20 (11). That is 76 in all, 16 of them on the guide card. The hero still uses sodaCan, plasticBag, batteryAA, bananaPeel and foamBox.

Run `node tools/check-items.mjs` (`items.js` must import nothing). It checks:
- 76 entries, unique ids, and every `bin` valid
- every `model` in MODELS (checked in collide.html, because MODELS needs three)
- every reason ends with a full stop, has no em dash, and uses no banned word

---

## 5. Experiment safety (critical)

### 5.1 What must not change
- `site/assets/js/experiment.js` is byte-identical. SHA-256 `6d7a0e030e219e2b88ce0796e243856cc58e86a45600995126c2637ce5ccad3c`. Check it before and after each phase.
- These stay the same:
  - the flag `sorting_coach` and the client key
  - `PASS_MARK` 8, `VERSIONS` labels and blurbs, `SDK_URL`, `TIMEOUT_MS`, `VISITOR_KEY`
  - the event names `game_start`, `practice_complete`, `final_complete` (value = score) and `final_pass`
  - the exposure point (`experiment.start()` on the Start press)
  - every timing in game.js
- The only difference between versions is the same as before: `control` gets the guide card and no feedback in practice, and `instant_feedback` gets no guide and the reveal after each practice item.
- `config.js` changes only like this. The data blocks are replaced by:
  ```js
  import { BINS as B, drawRound } from './items.js';
  export const BINS = B;
  const round = drawRound();
  export const PRACTICE = round.practice;
  export const FINAL = round.final;
  ```
  The key, flag, constants and VERSIONS lines stay character for character. `BINS` (name, note, short, examples) moves into items.js **with identical text**, so the guide card is unchanged. Record the new config.js SHA in EXPERIMENT.md.
- **game.js:** the flow is untouched. Two edits are allowed: the best-score line in `renderResults` (3.1) and the counted-once guard (5.4).

### 5.2 The draw (`items.js drawRound()`, takes no arguments)
- **Randomness:** `crypto.getRandomValues`, with Fisher-Yates and no seed. The function has no parameters and items.js imports nothing. It runs when config.js is imported, **before** the variant exists (the variant only arrives after Start), so it can't depend on the version. Both arms get the same method.
- **Practice (8):** for each bin, 1 easy and 1 tricky (4 tricky in total). Any item can appear, guide items included.
- **Final (10):** Recycle 3, Compost 2, Trash 2, Drop-off 3 (the same shape as the old round). Exactly 1 tricky per bin, so 4 tricky and 6 easy.
- **Final exclusions:**
  - No item from this round's practice.
  - No item with `guide: true`. These are the items named on the control guide card, so the final round is new items for both arms, as the hypothesis says.
- **Family rule:** at most one item per `family` within practice, and at most one within the final. A family may appear in both, because transfer from practice is the point.
- **Order:** shuffle each list, and redraw the order if any 3 in a row share a bin (up to 50 tries, then accept).
- **Replays:** "Play again" replays the same draw, which is the existing behaviour. Replays are not counted.
- `tools/check-items.mjs` runs 10,000 draws and asserts, for every draw:
  - sizes 8 and 10, bin counts as above, tricky counts 4 and 4
  - no overlap and no guide items in the final
  - families unique within each list
  - no triple from the same bin
  - `drawRound.length === 0`

  It prints how often each item appears so you can see that the spread is even.

### 5.3 The query string must travel (`links.js`)
`experiment.js` reads `?coach=` from `location.search` on load. A link that drops it would turn a demo player into a counted one.
- `links.js` reads `coach` from `location.search` once.
- `carryLinks(root)` sets `coach` on every same-origin `<a href>` (using `new URL(href, location.href)`; hash kept, e.g. `index.html?coach=control#faq`). It runs on load. It also adds a **capture-phase click listener** on `document` that does the same to any clicked same-origin anchor just before navigation, which covers links made by JS.
- Carry the raw value whenever `coach` is present, even if it is invalid, so the next page behaves exactly like the current one.
- `withQuery(url)` is exported for any scripted navigation. There must be no `location.href = ...`, `location.assign` or `<form>` that skips it.
- Every page imports links.js: index (via main.js), play, sort, binornot, odd, rush.
- **Check:** for each page opened with `?coach=control`, run `[...document.querySelectorAll('a[href]')].filter(a => new URL(a.href).origin === location.origin && !a.href.includes('coach=control'))`. It must return `[]`. Also click through hub, then sort, then `More games`, then `All games`, then brand, then `index.html` with the network panel open: there must be no request to `esm.sh` or Flagsmith at any step.

### 5.4 Isolation of the new games
- binornot.js, odd.js, rush.js, hub.js, main.js, arcade.js, items.js, kit.js, thumbs.js, flight.js, rush-*.js and stage.js must not import, directly or transitively, `experiment.js`, `config.js` or `game.js`.
- `node tools/check-imports.mjs` parses static and dynamic `import` in every page's module entry, recursively. It asserts that experiment.js is reachable only from sort.html.
- At runtime on every page except sort.html, the console has no `[experiment]` lines and `localStorage` is not written with `tot_visitor_id` by that page.
- **Counted once per browser (judgement call, recommended).** Now that players come back to sort.html from the hub, a reload would send a second `game_start`, `final_complete` and `final_pass` for the same ID. That is worse than before, because the player has already seen the answers. The fix is one edit in `startFlow`:
  - change `if (!S.played)` to `if (!S.played && !seen())`, where `seen()` reads localStorage `tot_sort_counted`
  - set that key, in try/catch, right after `experiment.track('game_start')`
  - this applies to both arms the same way, and changes no event or timing
  - nothing goes to Flagsmith unless `mode === 'live'`, as before

  If the owner rejects this change, write "a reload can count a second round from the same browser" in the limitations instead.

### 5.5 Limitations to add to EXPERIMENT.md (exact text)
- "Items are drawn at random for each player from a pool of 76, with the same method for both versions: 8 practice items (2 per bin, 4 tricky) and 10 final items (3, 2, 2, 3 by bin, 4 tricky). The final round never repeats a practice item or an item named on the guide card."
- "The site also has three other games that show the right bins. They send nothing, but a player who plays them first may already know some answers. This applies to both versions equally, and may shrink the gap between them."
- "The simulated visitors were sent before items became random. The simulator does not use items, so its programmed odds are unchanged."

Also update "What stays identical" in EXPERIMENT.md and DESIGN.md section 2, and fix DEMO.md (the experiment-section shot becomes EXPERIMENT.md on screen, and the demo URLs become `sort.html?coach=...`). Note that the hero shows 5 guide items, which are never in a final round.

---

## 6. Visual design and copy

Same world, tokens and fonts as today (`:root` in style.css; Bricolage Grotesque, Atkinson Hyperlegible, JetBrains Mono). Every string below ships verbatim. No em dashes anywhere.

### 6.1 Shared shell (every page)
- **Nav:** the existing floating pill.
  - Home: `Games`, `FAQ`, `Play` button.
  - Game pages: brand plus a `All games` button-sm, and on desktop also the `Games` and `FAQ` links.
- **Game pages:**
  - Background: canvas with the sky band from `.game` (gradient `#dcecf4` to canvas).
  - `main.arcade`: width min(1100px, 100% - 2·pad), padding-top nav + 28 px.
  - Title row: back chip `← All games` (mono chip, links to play.html), then an h1 in Bricolage 800 clamp(2rem, 4.2vw, 3.2rem), then one line of ink-2 at 1.1rem.
  - Then `.game-card`.
- **HUD row** (new games): flex with a 10 px gap, mono chips `.chip` with a label in ink-2 and a value in ink 700. Timer bar: 8 px tall, radius 8, track `--panel-tint`, fill `--sunflower`, transform scaleX.
- **Toast:** at the bottom centre of the card. White panel, radius 18, 14×18 padding, shadow as on the feedback panel. A check or cross icon plus the words. Never colour alone.
- **Results:** reuse `.score-row`, `.score-ring` and `.answers` tiles. The `New best!` chip is sunflower with ink text.

### 6.2 Hub (`play.html`)
Title tag `Games | Trash or Treasure`.
- **Header:** kicker `The games`, h1 `Pick a game.` (Bricolage 800, clamp(2.6rem, 6vw, 4.4rem)), sub `Four quick games about where things go. Each one takes a few minutes.`
- **Featured card** (full width, 2 columns ≥ 900 px):
  - text left; art right, 1.1:1, radius 26, gradient `#bfdef3` to `#e9f1ea`
  - tag `Start here` (sunflower pill, ink text)
  - h2 `Can you sort it?`, line `Eight practice items, then ten for your score. About two minutes.`
  - chips `2 min`, `18 items`, `Keys 1 to 4`
  - best line, then a `Play` btn-lg to `sort.html`
  - art: four `.cbin` (size 72) in a row with one item thumbnail arcing above along a dotted sunflower path
- **Three cards below** (3 columns ≥ 1100 px, 2 at 720 to 1099 with the third spanning, 1 below 720). White, radius 28, padding 22, art area 180 px tall at the top with radius 20.
  - **Belt Rush:** `Items ride the belt. Sort each one before it falls off the end.` Chips `Until 3 misses`, `Gets faster`. Art: a charcoal belt strip with sunflower rails and three item thumbnails riding it. The cleats animate on hover only.
  - **Bin or Not:** `One item, one bin. Yes or no? You have 45 seconds.` Chips `45 sec`, `Swipe or arrows`. Art: one large `.cbin` with its lid tilted open, a `?` bubble, and `Yes` / `No` pills.
  - **Odd One Out:** `Three of these go in the same bin. Find the one that doesn't.` Chips `8 rounds`, `No timer`. Art: a 2×2 grid of thumbnails, one tilted 6° with a sunflower outline.
- **Best line:** `Your best: {b}` (sort: `Your best: {b} out of 10`), or `Not played yet` in ink-2.
- **Card behaviour:** the whole card is clickable (stretched link on the title), the visible button reads `Play`, and the focus ring is on the card.
  - Hover: lift 4 px and the art lids wiggle once.
  - Entrance: existing `.reveal` / `.rv` stagger.
  - Reduced motion: none of this motion.
- **Thumbnails:** one `thumbs.js` render pass after load, idle-callback, at most 10 items, cached in sessionStorage as data URLs. If WebGL fails, the art keeps its CSS bins only.
- **Footer:** the same as home.

### 6.3 Game screen copy
- **Bin or Not:** h1 `Bin or Not`. Line `Does it go in that bin? Yes or no.` Start rules:
  1. `You get one item and one bin.`
  2. `Say yes if it goes in that bin, no if it doesn't.`
  3. `You have 45 seconds. Wrong answers stop the clock while you read why.`

  Button `Start`. Hint `Tap the buttons, swipe, or use the arrow keys.`
- **Odd One Out:** h1 `Odd One Out`. Line `Three go together. One doesn't.` Rules:
  1. `You see four items.`
  2. `Three of them go in the same bin.`
  3. `Tap the odd one. Eight rounds, no timer.`

  Hint `Tap a card or press 1 to 4.`
- **Belt Rush:** h1 `Belt Rush`. Line `Sort it before it falls off.` Rules:
  1. `Items ride the belt toward the end.`
  2. `Pick a bin for the front item.`
  3. `A wrong bin or a dropped item costs a heart. You have three.`

  Hint `Tap a bin or press 1 to 4.`
- **Shared:** `Right!` · `Not quite. It goes in {Bin}.` · `Play again` · `All games` · `Ones to remember` · empty list `No misses. Nice sorting.` · `New best!` · `Your best: {b}` · countdown `3` `2` `1` `Go`.

### 6.4 Home page trims
- FAQ heading stays `Good questions.`
- **Q2 "Is my data collected?":** `Only a random ID and game events. No names, no emails. The ID lives in your browser. The sorting game, Can you sort it?, compares two ways of teaching, so it sends four events: game started, practice finished, final score, and passed or not. The other games send nothing.`
- **Q4 "What happens to my score?":** `You see it at the end, with the answers and the reasons. In Can you sort it?, your first round also counts as one number under your random ID. Best scores stay in your browser. There is no leaderboard.`
- Q1 and Q3 stay as they are.

### 6.5 Phone (375×812)
- Nav pill 56 px. On game pages it shows brand plus `All games` only.
- **Hub:** single column, 16 px gutters, featured art on top at 200 px, card art 150 px, titles 1.6rem, `Play` buttons full width at 52 px.
- **Bin or Not:**
  - canvas 300 px tall
  - question pill 1.4rem
  - Yes and No buttons in a sticky footer bar (2 columns, 64 px tall, `padding-bottom: max(12px, env(safe-area-inset-bottom))`, white with a top hairline)
- **Odd One Out:** a 2×2 grid of cards about 165 px square with names at 0.95rem. `Next` is a sticky footer like the one above.
- **Belt Rush:** canvas 340 px tall with the narrow camera, and 4 bin buttons in one row, 60 px tall, icon plus short name.
- **Sorting game:** as today.
- Check 375×667 and 768×1024 as well. Nothing may be hidden behind the sticky bar.

---

## 7. Build order and acceptance

### P1 (must, about 6 to 7 h)
1. Record the SHA of experiment.js. Write `items.js` (BINS moved verbatim, 76 entries, `drawRound`), edit config.js as in 5.1, and write `tools/check-items.mjs`. Run it. (1 h)
2. Write `flight.js` and `hero-motion.js`. Fix the hero (1.3) and the stage flights (1.4). Write `dev/collide.html`. Iterate until it passes for the hero and stage with the 18 hand-built models. (2 h)
3. Write `kit.js` archetypes and the 58 kit models, then `MODEL_POSE`. Add the colour audit. Re-run collide for all 76 models. (2 h)
4. Pages: trim index, move the game to sort.html plus sort.js, add links.js, hub.js plus play.html with CSS art (thumbnails can come later), and write `tools/check-imports.mjs`. (1 h)
5. Bin or Not: `arcade.js` plus `binornot.html` and `.js`, `stage.ask`. (1.5 h)

### P2 (should, about 3 to 4 h)
6. Odd One Out (`thumbs.js` extraction first). (1.25 h)
7. Belt Rush (`rush-layout.js`, `rush-stage.js`, `rush.js`), then add the rush scene to collide.html. (2.5 h)
8. Docs: EXPERIMENT.md, DESIGN.md and DEMO.md updates from 5.5.

### P3 (polish)
- Hub card thumbnails.
- A dark "contents heap" mesh inside each hero bin, just under the peek items.
- The `+1` float.
- Dead CSS cleanup.
- A static 375-wide screenshot pass of every screen.

### Acceptance checklist
- [ ] `shasum -a 256 site/assets/js/experiment.js` returns `6d7a0e03…5ccad3c`.
- [ ] config.js diff: only the data block is replaced by the 4 import and export lines. Key, flag, constants and VERSIONS are unchanged.
- [ ] game.js diff: only the best-score line and the counted-once guard (if approved).
- [ ] `node tools/check-items.mjs` passes: 76 items, all 10,000 draws valid, no em dashes or banned words.
- [ ] `node tools/check-imports.mjs` passes: experiment.js is reachable only from sort.html.
- [ ] `dev/collide.html?coach=control` shows `PASS`, with zero failures across hero, stage (both layouts, all 76 models, all 4 bins) and rush. The colour audit is empty.
- [ ] Hero at p = 0.80, 0.85, 0.90 and 1.0 (screenshots): items arc above open lids and drop straight in. The finale lids are fully open behind the openings. The bag reads as a bag. Scrolling back up reverses it cleanly.
- [ ] Static hero at 375×812 and 768×1024: open lids are not cut off, with no empty gap under the copy.
- [ ] index.html has no bins, game or experiment section, and no `#experiment`, `#bins` or `#game` link anywhere on the site.
- [ ] Every Play CTA on index goes to play.html. Every same-origin link on every page carries `coach=control` when opened with it (5.3 check). The click-through shows no Flagsmith or esm.sh request.
- [ ] sort.html with `?coach=instant_feedback`: the reveal works. With `?coach=control`: the guide card is identical to before. The chip reads `Demo mode, not counted`. Practice is 8 items (2 per bin) and final is 10 (3, 2, 2, 3) with no overlap. Reloading gives a new draw.
- [ ] The new games play start to end with mouse, touch (375 emulation), keyboard only, and reduced motion on. Best scores persist and show on the hub.
- [ ] No console errors on any page. 60 fps on the hub and Bin or Not on a mid laptop. Belt Rush stays at 50 fps or more with 6 items on the belt.
- [ ] Copy: no em dashes. Run `grep -rniE 'leverage|seamless|empower|unlock|robust|actionable|data-driven|solutions|testament|landscape|delve|elevate' site` and get nothing back. No invented stats or testimonials.
