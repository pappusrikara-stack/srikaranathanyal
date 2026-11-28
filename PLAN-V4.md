# Trash or Treasure v4: arcade UI, Pile Up, longer hero hold

Spec for the builder (Sonnet). The time is tight. **P1 must be working and shippable about 2.5 h after you start. Stop all work about 4 h after you start.** At the end of every tier the site must work fully. If a step overruns, ship the simpler fallback named in that step.

**Rules carried over from v3 (still binding):**
- Open every page with `?coach=control` or `?coach=instant_feedback`. Never press Start on sort.html without one.
- `review/site-v3/` is a backup. Do not touch it.
- `site/assets/js/experiment.js` must stay byte-identical. SHA-256 `6d7a0e030e219e2b88ce0796e243856cc58e86a45600995126c2637ce5ccad3c`. Check it before and after each tier.
- `config.js` and `game.js` are not edited at all in v4.
- Copy: short plain sentences. No em dashes. None of these words: leverage, seamless, empower, unlock, robust, actionable, data-driven, solutions, testament, landscape, delve, elevate. That includes level locks: write `Clear level 3 to open this.` No invented stats.

---

## 0. What is weak now (from review/v3-*.png) and the fix

| Weak now | Fix in v4 |
|---|---|
| Games sit in a white card inside a scrolling web page. The nav, page title and footer stay around play. On v3-sort and v3-rush the h1 is cut off under the nav, and the footer shows below the card. | During play the game is a full-viewport screen (`.gs`, fixed, `100dvh`). The nav, title row and footer are hidden. Nothing scrolls during play at 375x812 or 1440x900. |
| The HUD is tiny 12 px mono chips (`SCORE 0`, `BEST 0`). Hearts and score carry no weight. | Big HUD pills with 28 to 34 px Bricolage 800 numbers, a thick timer bar, and a combo meter. |
| Bin buttons are flat rectangles. The key numbers are 10 px grey badges. | Chunky bins with a 3D bottom edge that press down 6 px, an icon, the name, and a 22 px key cap. The lid opens on hover and on target. |
| The hub looks like a SaaS landing page: four white cards, three identical blue `Play` buttons, and `Not played yet` as the only progress. | A dark arcade hub with two hero tiles (`Can you sort it?` and the new `Pile Up`), a star counter, a mini level path, and per-game best badges. |
| No sound, no pause, no transitions, no reward moments. Results are mostly text. | WebAudio sound effects with a mute button, a pause overlay, screen wipes between screens, particles, screen shake, score pops, and star results. |
| Light sky on a light page with a light card. Nothing pops. | One art direction, "Night Yard" (section 1): a deep indigo stage with a warm spotlight, so items and bins glow. |

---

## 1. Art direction: "Night Yard"

The game world at dusk under work lights. It feels like a toy arcade cabinet: deep indigo, chunky glossy shapes, warm sunflower light, and bright bin colours. The home page (hero, FAQ) keeps today's light look. Game pages and the hub use Night Yard.

### 1.1 Tokens (new file `site/assets/css/game.css`, linked after style.css on play.html, pile.html, binornot.html, odd.html, rush.html, sort.html)
```css
.gs, .hubx {
  --g-bg0:#0d1330; --g-bg1:#1a2254; --g-bg2:#33296b;           /* stage gradient top to bottom */
  --g-spot:rgba(255,200,61,.20);                                /* radial spotlight on the play area */
  --g-floor:#241d4f; --g-floor-rim:#ffc83d;
  --g-glass:rgba(255,255,255,.08); --g-glass-b:rgba(255,255,255,.16);
  --g-text:#f7f4ea; --g-text2:#b8bedc; --g-gold:#ffc83d; --g-gold-d:#d99a00;
  --g-good:#38d67a; --g-bad:#ff5a5f; --g-combo:#ff8a3d;
  --g-r-d:#1546c9; --g-c-d:#1d6633; --g-t-d:#3a4046; --g-d-d:#a3271f; /* bin bottom edges */
  --g-ease-pop:cubic-bezier(.34,1.56,.64,1); --g-ease-out:cubic-bezier(.22,.8,.24,1);
}
```
- **Background:** `radial-gradient(60% 45% at 50% 42%, var(--g-spot), transparent 70%), linear-gradient(180deg, var(--g-bg0), var(--g-bg1) 55%, var(--g-bg2))`. Add 40 tiny "stars" as one CSS `background-image` of radial dots at 0.25 opacity in the top 30%.
- **Type:** numbers and titles are Bricolage Grotesque 800 with `letter-spacing:-.02em` and `text-shadow:0 3px 0 rgba(0,0,0,.35)`. Labels are Atkinson 700, uppercase, 12 px, `letter-spacing:.12em`, colour `--g-text2`. Mono is for key caps only.
- **Sizes:** HUD numbers 34 px desktop and 26 px phone. Overlay titles `clamp(2.4rem, 7vw, 4.5rem)`. Buttons are 18 px text.
- **Buttons (`.gbtn`):** height 60 px (52 px on phone), radius 18, padding 0 28 px. Primary: gold `--g-gold` face, ink `#13261f` text, `box-shadow:0 6px 0 var(--g-gold-d), 0 14px 24px rgba(0,0,0,.35)`. Press: `translateY(6px)` and shadow `0 0 0`, 80 ms. Secondary: glass face, `--g-glass-b` 2 px border, white text, `0 6px 0 rgba(0,0,0,.35)`.
- **Glass panels (`.gpanel`):** `--g-glass` fill, 1.5 px `--g-glass-b` border, radius 24, `backdrop-filter: blur(10px)`.
- **Focus ring:** 3 px `--g-gold` outline, 3 px offset, on everything.
- **Contrast:** `--g-text` on `--g-bg1` is well above 7:1. `--g-text2` is above 4.5:1. Check it.

### 1.2 Motion timings
| Moment | Timing |
|---|---|
| Screen change (start, level select, play, results) | 360 ms. The old screen goes to opacity 0 and scale .96. The new one goes from scale 1.04 to 1. `--g-ease-out`. |
| Overlay in (pause, mistake card, results) | 280 ms. Scrim to `rgba(8,10,30,.7)`, card from translateY(24px) scale .92 with `--g-ease-pop`. |
| Button press | 80 ms down, 140 ms back. |
| Score pop `+120` | 700 ms. Rises 48 px, scale 1.3 to 1, fades over the last 250 ms. |
| Combo badge bump | 220 ms, scale 1 to 1.25 to 1, `--g-ease-pop`. |
| Screen shake (wrong) | 280 ms on `.gs-stage` only, never the HUD. Offsets of 7, -6, 4, -3, 1 px in x with 2 px of y. |
| Particles (right sort) | 16 particles in the bin colour plus gold, 650 ms, gravity 1400 px/s², on one shared `<canvas class="fx">` over the stage. |
| Timer at 10 s or less | The bar turns `--g-bad`, pulses scale-y 1 to 1.25 once a second, and a tick sound plays. |
| Stars on results | Each star scales 0 to 1.2 to 1 over 360 ms, 280 ms apart, with a chime and a burst of 10 gold particles. |

### 1.3 Reduced motion (`prefers-reduced-motion: reduce`)
No shake, no particles, no flights or falls, and no screen scale. Items leave and arrive with a 120 ms opacity fade. Stars appear at once. Score pops show for 700 ms without moving. The timer still counts. Sounds still play unless muted.

### 1.4 Sound: new `site/assets/js/sfx.js`
Imports nothing. One `AudioContext`, created and resumed on the first `pointerdown` or `keydown`. Master gain 0.45. Mute is stored in localStorage `tot_mute` ('1' or '0'), wrapped in try/catch. API: `sfx.play(name, opts)`, `sfx.muted()`, `sfx.setMuted(b)`, `sfx.bindButton(el)`. The button toggles, sets `aria-pressed`, and swaps the icon (speaker / speaker with a slash). Keyboard: `M`.

All sounds are synthesised, with no audio files. Each one uses an oscillator or noise buffer, a gain envelope (attack 5 ms, exponential release) and an optional biquad filter.

| name | recipe |
|---|---|
| tap | sine 660 Hz, 40 ms, gain .25 |
| pick | triangle 520 to 780 Hz glide, 70 ms |
| whoosh | white noise, bandpass 900 to 2400 Hz sweep, 220 ms, gain .18 |
| lid | square 180 Hz, 30 ms, lowpass 900, gain .15 |
| thunk | sine 140 to 70 Hz, 120 ms, plus noise lowpass 400 for 60 ms |
| right | triangle 784 Hz then 1047 Hz, 70 ms each. `opts.combo` raises both by `min(combo,8)` semitones |
| wrong | square 196 to 110 Hz, 220 ms, lowpass 1200, gain .2 |
| drop | noise lowpass 300 for 160 ms, plus sine 90 to 50 Hz for 180 ms (item lands on the pile) |
| tick | sine 1200 Hz, 25 ms, gain .12 |
| win | triangle arpeggio C5 E5 G5 C6, 90 ms apart, the last held 300 ms |
| lose | triangle G4 E4 C4, 140 ms apart |
| star | sine 1319 Hz plus 1976 Hz, 250 ms bell decay |

### 1.5 Shared game shell (`game.css` plus a small `site/assets/js/gameshell.js`)
gameshell.js imports only `links.js` and `sfx.js`. It exports `enterPlay()` and `exitPlay()`, which toggle `html.playing`. That class hides `.nav`, `footer`, `.arcade-head` and the title row, and locks scroll with `overflow:hidden` on html and body. It also exports `pauseOverlay({ onResume, onRestart })`, `wipe(fromEl, toEl)`, `shake(el)`, `burst(x, y, colors)`, `popText(x, y, text)` and `stars(el, n)`.

**`.gs` layout:** `position:fixed; inset:0; height:100dvh; display:grid; grid-template-rows:auto 1fr auto`.
- **HUD row (top):** 64 px tall on desktop, 56 px on phone, padding `max(10px, env(safe-area-inset-top))` 16 px. Left: a pause button (48 px round glass). Then the pills. Right: the mute button (48 px).
- **Stage (middle):** fills the rest.
- **Control row (bottom):** padding-bottom `max(12px, env(safe-area-inset-bottom))`.
- **Pause:** button, `P` or `Esc`, and automatic pause on `visibilitychange` hidden. The overlay holds `Paused`, then `Resume` (primary), `Restart`, `Levels` (Pile Up only) and `All games`. Links go through `withQuery`. The clock stops while paused.

---

## 2. Pile Up (new headline game, `site/pile.html`)

**Pitch:** `Pile Up. Clear the heap before the clock runs out. Every wrong bin drops more on the pile.`

### 2.1 Files
- `site/pile.html`: same head, fonts, import map and SVG sprite (`#i-recycle` and the rest) as binornot.html. Links style.css and game.css. Entry `assets/js/pile.js`.
- `site/assets/js/pile-levels.js`: data only. Imports nothing.
- `site/assets/js/pile-layout.js`: pure slot maths. Imports nothing. Easy to test in node.
- `site/assets/js/pile.js`: the game. Imports items.js, thumbs.js, arcade.js (readBest, saveBest, countdown, BIN_NAME, icon, reduced), links.js, sfx.js and gameshell.js. Never experiment.js, config.js or game.js.
- `thumbs.js`: add one option, `thumbnails(ids, { px, format })`. `format` defaults to `'image/png'`, so old callers behave the same.

### 2.2 Rendering decision: a 2.5D layered heap of pre-rendered thumbnails
No live 3D in Pile Up. Each item is a pre-rendered transparent thumbnail from the real 3D model, placed in a **precomputed hex-stacked slot**. A slot's draw order is fixed, so overlaps read as items resting on items. They are never items passing through each other, because nothing is 3D. Bins are DOM and CSS in layers (back rim, item, front body), so an item going in passes **between** the layers. Nothing can show through a lid or the floor.

**Thumbnails:**
- 192 px, `image/webp` at quality .85, cached in memory and in sessionStorage under `tot_th192_{id}` (try/catch, skip if full).
- Render on the level select screen, in chunks of 3 ids per `requestIdleCallback` (fallback `setTimeout(…, 16)`).
- Do the ids for the selected level first, then the rest of the pool.
- Press Play: if a level's thumbs are not ready, show `Getting the pile ready` with a gold progress bar. Under 1 s is typical.
- If WebGL fails, each item is a rounded cream token showing its name at 12 px. The game still works.

### 2.3 Slot layout (`pile-layout.js`)
`layoutPile(W, H, cap)` returns `{ S, slots: [{ id, row, col, x, y, rot, z, down:[ids], up:[ids] }] }`. W and H are the pile area in px.
- Find the largest sprite size `S` from 120 down to 50 (step 2) where the capacity is at least `cap` and the heap height fits. Spacing: `dx = 0.74*S`, `dy = 0.56*S`. Bottom row count `n0 = floor(0.94*W/dx)`. Row r has `n0 - r` slots and is offset by `r*dx/2`, so the heap is a pyramid. Rows grow until the capacity reaches cap. Need `rows*dy + S*0.5 <= H*0.92`.
- Centre of slot (r, c): `x = W/2 + (c - (n_r - 1)/2)*dx`, `y = floorY - S/2 - r*dy`, with `floorY = H - 0.04*H`.
- Jitter is seeded per slot, never random per frame: x ±0.06 S, y ±0.04 S, `rot` ±13°.
- `z = r*100 + (50 - |c - (n_r-1)/2|)`. Higher rows draw on top, and the centre draws over the edges.
- `down` holds the 2 slots of row r-1 under it. `up` holds the 2 slots of row r+1 over it.
- **Fill order** (`order`): by row, then by distance from centre. The start pile fills the first N slots in that order, so every item has support. Assign items to slots in shuffled order.
- **Check this once in node:** for every cap from 8 to 34, and for (W,H) of (351,430) phone and (1180,520) laptop, the capacity is at least cap, every slot is inside [0,W]x[0,H], and no sprite box goes below floorY. Write `tools/check-pile.mjs`.

**Floor:** an ellipse `.pile-floor` under the pyramid. Its width is `n0*dx + S`, its height `0.22*S`, fill `--g-floor` with a 2 px `--g-floor-rim` top rim glow. Items in row 0 sit with their sprite bottom 0.08 S above floorY. Each sprite has `filter: drop-shadow(0 6px 5px rgba(0,0,0,.45))`.

**Settle (gravity) after an item leaves slot k:** loop over occupied slots, row ascending. If a slot has r > 0 and both of its `down` slots are empty, move its item to the empty down slot nearer the centre. Animate with translate, ease-in 180 ms, then a 4 px bounce over 90 ms. Repeat until nothing moves. Items with one support stay put. That is fine for a heap.

**Extra item drop (penalty):** the target is the free slot in fill order whose `down` has at least one occupied slot (or which is in row 0). The item starts at stage top minus S, falls ease-in over 420 ms, squashes (scaleY .85, 90 ms), and plays `drop`. Shake the stage, show a small dust puff (8 grey particles), and pop `+1 item` in `--g-bad`.

### 2.4 Play screen layout
**Laptop 1440x900:**
- HUD: pause | `LEVEL 4` pill | timer pill (bar 260x14 px, radius 7, plus `0:48` at 34 px) | `LEFT 12` pill | score pill with combo badge `x3` | mute.
- Stage: 900 - 64 - 220 = 616 px tall. The pile area is centred, max width 1180 px, height 520 px.
- **Hand card:** a glass pill above the bins, centred, 44 px tall, reading `{item name}` in 20 px Bricolage 700. After a wrong sort it also shows the tag `Goes in {Bin}`.
- Bin row: 4 bins of 210x170 px, 28 px gap, centred.

**Phone 375x812:**
- HUD 56 px: pause, timer (bar 110 px plus `0:48` 24 px), `LEFT 12`, score. LEVEL moves into the pause overlay.
- Stage: about 812 - 56 - 196 = 560 px. Pile area 351x430, hand card 40 px under it.
- Bin row: 4 bins at `(100vw - 24px - 3*8px)/4` (about 82 px) wide and 132 px tall, 8 px gap.
- Nothing scrolls. Also check 375x667: the bins shrink to 112 px tall and the pile area takes the rest.

**Bin (`.gbin`, CSS only):**
- Layers, bottom to top: `.gbin-back` (the dark inside rim ellipse), `.gbin-slot` (where items fall, `overflow:hidden`, whose bottom edge is the rim line), `.gbin-body` (the front body in the bin colour with an 8 px darker bottom edge in `--g-?-d`, a white icon at 40%, and the name in 15 px Atkinson 700 white), `.gbin-lid` and `.key` (a 22 px mono key cap top-right, white at 0.9 on 25% black).
- The lid hinges at the back. Open is `perspective(300px) rotateX(70deg) translateY(-6px)`, with transform-origin top. It sits at z under `.gbin-slot`, so a flying item is always drawn in front of an open lid.
- Hover, keyboard focus or drag-over opens the lid 40% and lifts the bin 4 px.

### 2.5 Controls
- **Always one item in hand.** After every sort, the game auto-picks the top item: highest row, then nearest the centre. It gets a lift (`translateY(-8px) scale(1.12)`, z +1000), a gold glow ring, and a bobbing name tag.
- **Mouse and touch:**
  - Tap an item to put it in hand (`pick` sound). Tap a bin to send it.
  - Or drag an item onto a bin. Use pointer events: the drag starts after 8 px of movement, the item follows the finger at scale 1.15, and dropping on a bin rect sends it. Dropping elsewhere puts it back.
  - **Tap hit-test:** among items whose centre is within 0.6 S of the pointer, choose the highest z. This makes overlapped items easy to hit on phones.
- **Keyboard:**
  - `1` to `4` send the item in hand to Recycle, Compost, Trash or Drop-off.
  - Arrow keys move the hand to the nearest item in that direction. Enter or Space does the same as a tap.
  - `P`/`Esc` pause. `M` mute.
- **Lock while busy:** while a flight runs (420 ms) input is buffered for 1 key only, so fast typing does not drop keys.

### 2.6 Rules and feedback
- **Right bin:** the item flies along a quadratic arc. It peaks 120 px above max(start, bin mouth), takes 420 ms, and scales to 0.7.
  - The lid opens at t = 0 and is fully open by 140 ms.
  - At t = 0.75 the item is re-parented into `.gbin-slot` at the same screen spot and drops 60 px out of sight.
  - The lid closes at 520 ms (`lid` sound). Then `thunk`, `right` (with combo pitch), particles, and a score pop over the bin.
  - Settle the pile, then pick the next item.
- **Wrong bin:**
  - The item flies to the chosen bin. The lid opens. The item bounces off the rim and arcs back to its slot (560 ms). Play `wrong`.
  - The bin shakes (±4° wobble, 240 ms). The combo resets.
  - The **mistake card** slides up over the bins: a ✕ icon, `Not quite. {Name} goes in {Bin}.` and the item's `why` sentence. The clock pauses while it shows: 1800 ms, or until the player taps or presses any key.
  - The item keeps a `Goes in {Bin}` tag in that bin's colour, so the player can fix it.
  - Then the penalty runs: 1 extra item falls (2 from level 7 on). If the pile is at cap, no item falls and the clock loses 3 s instead. Pop `-3s`.
- **Extra items:** drawn from the level's pool and never one already on the pile. If the pool runs out, take any item from the 76 that is not on the pile.
- **Cap:** `cap = min(start + 8, 34)`. The pile can never pass it.
- **Win:** the pile reaches 0. Then play `win` and the results. **Lose:** the timer hits 0. Then play `lose` and the results with `{n} left on the pile.`
- **Score:** each right sort scores `100 * mult`. `mult = 1 + 0.25*min(streak-1, 8)`, so it caps at x3. The badge shows `x1.5` and up. Winning adds `20` per whole second left.
- **Stars (win only):** 1 star for a clear. 2 stars for a clear with at least 30% of the time left. 3 stars for a clear with at least 45% left and at most 1 mistake.
- **Level gating:** level n+1 opens when level n has at least 1 star. Level 1 is always open. A locked node shows a padlock, and the text `Clear level {n} to open this.`
- **Storage:** localStorage `tot_pile_v1` = `{ "levels": { "1": { "stars": 3, "best": 2140 } }, "daily": { "date": "2026-11-28", "best": 1800 } }`, wrapped in try/catch. If it is corrupt, start fresh.

### 2.7 Levels (`pile-levels.js`)
`mix` sets which pool items are eligible. `tricky` is the share of tricky items in the start pile, rounded. Pull items with distinct ids. A family may repeat in a pile.

| # | name | start | time | pool | tricky | drop | twist |
|---|---|---|---|---|---|---|---|
| 1 | First pile | 8 | 60 s | Recycle and Compost only, easy | 0 | 1 | none |
| 2 | All four bins | 10 | 60 s | all bins, easy | 0 | 1 | none |
| 3 | Getting tricky | 12 | 65 s | all | 25% | 1 | none |
| 4 | Paper or not | 12 | 60 s | families paper, box, dirtyPaper, receipt, cup, tube, tube-mixed, plus any 3 | 50% | 1 | none |
| 5 | Bag day | 14 | 65 s | bin dropoff/trash heavy: film, snackBag, pouch, wrap, plus any 4 | 50% | 1 | none |
| 6 | Kitchen floor | 16 | 70 s | compost all, plus trash items gum, sponge, coffeePod, paperCup, plus any 2 | 40% | 1 | none |
| 7 | Gadget drawer | 16 | 65 s | battery, lithium, device, cord, bulb-mercury, bulb-old, plus any 4 | 50% | 2 | none |
| 8 | Lookalikes | 18 | 75 s | glass, brokenGlass, ceramic, bottle, jug, can, smallPlastic, plus any 4 | 50% | 2 | none |
| 9 | Big heap | 22 | 90 s | all | 50% | 2 | every 15 s, 1 free item falls in (cap still applies) |
| 10 | The mountain | 26 | 100 s | all | 60% | 2 | every 12 s, 1 free item falls in |

"Plus any k" means k random others from the full pool. Levels 1 and 2 still show all four bins.

**Daily pile (P3, nearly free):** a tile under the map. 20 items, 80 s, 50% tricky, drop 1. Items come from a mulberry32 PRNG seeded with the local date `YYYYMMDD`, so everyone gets the same pile that day. The best score for today only. Copy: `Daily pile. Same heap for everyone today.`

### 2.8 Screens and copy (pile.html)
1. **Level select (default):**
   - Header: back chip `All games`, title `Pile Up`, line `Clear the heap before the clock runs out.`, and a total `{s} of 30 stars`.
   - **Map:** 10 round nodes of 76 px on a dotted gold path. Desktop: a snake, 5 nodes then 5 back. Phone: a 2-column zigzag with 12 px of scroll allowed (this screen is not play).
   - Each node shows its number in 30 px Bricolage, 3 small stars under it (gold or `--g-glass-b`), the level name on hover/focus, and a lock if closed.
   - The current level (first one without 3 stars that is open) pulses gently.
   - Tap opens the **level card overlay**: name, `{start} items`, `{time} seconds`, the twist line if any, best score and stars, `Play` (primary) and `Back`.
2. **How to play** (first visit only, flag `tot_pile_seen`): three lines.
   - `Tap an item, then tap its bin. Or drag it there.`
   - `Keys 1 to 4 send the item in your hand.`
   - `Wrong bin? One more item falls on the pile.`

   Button `Got it`.
3. **Countdown:** `3 2 1 Go` from arcade.js, inside `.gs`, with `tick` and then `pick` on Go.
4. **Play:** section 2.4.
5. **Results overlay:**
   - Win: title `Pile cleared!`, the stars, then `Score {n}`, `Best {b}` or a `New best!` chip, `{m} mistakes`.
   - Lose: `Time's up.`, `{n} left on the pile.`, and the score.
   - Then `Ones to remember`: up to 4 missed items, each a thumbnail, name, `Goes in {Bin}` and the why.
   - Buttons: `Next level` (win and next is open) or `Try again`, then `Levels` and `All games`.

### 2.9 Accessibility
- Pile items are `<button>` elements with `aria-label="{name}"`. The one in hand has `aria-pressed="true"`. Use roving tabindex: only the item in hand has tabindex 0.
- Bins are `<button>` elements with `aria-label="{Bin}, key {n}"`.
- One `aria-live="polite"` region says: `Right. {n} left.` / `Not quite. {Name} goes in {Bin}. One more item fell on the pile.` / `{s} seconds left.` at 30 and 10.
- Every right or wrong signal pairs an icon and words with the colour.
- All targets are at least 44 px, apart from pile sprites at small S. Those are covered by the 0.6 S nearest-centre hit-test and the keyboard.

---

## 3. Hub (`play.html`) rebuild

Night Yard background. Keep the nav (light pill) and the footer. Title `Pick a game.` and line `Five quick games about where things go.`

- **Hero row**, 2 tiles side by side at 1100 px and up, stacked below that. Each tile has radius 32, a gradient face and a 6 px darker bottom edge, plus hover lift 6 px and a `tap` sound.
  - Left, **`Can you sort it?`**: tag `Start here`, line `Eight practice items, then ten for your score.`, `Your best: {b} out of 10`, `Play`. Keep its current art (four bins and an arcing can).
  - Right, **`Pile Up`** (tag `New`): line `Clear the heap before the clock runs out.`, plus a mini map of 10 dots coloured by stars, `{s} of 30 stars`, and `Play`. The art is a CSS-stacked mini heap of 9 thumbnails using the same layout code at S = 46.
- **Row of 3 smaller tiles:** Belt Rush, Bin or Not, Odd One Out. Each has its current art, a best badge (`Best {b}` gold pill, or `New` glass pill if unplayed) and one chunky `Play` button. Thumbnails as today.
- Phone: one column, tiles full width, art 170 px.

---

## 4. Home hero: a longer hold on the final beat

Today `.hero{height:640vh}`. `progress()` maps scroll over `r.height - innerHeight = 540vh` to p 0..1. Band 4 (`Play the sorting game`) runs 0.70 to 1, and the finale settles at p = 0.995.

**Change: add 200vh of pure hold at p = 1, with the earlier pace unchanged.**
- style.css: `.hero{height:840vh}` (only the 3D scrub rule; leave `height:auto` for the static, phone and no-3d rules).
- hero.js `progress()`:
  ```js
  const ANIM_VH = 5.4;   // the old 540vh of travel that maps to p 0..1
  function progress() {
    const r = root.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, ANIM_VH * window.innerHeight));
  }
  ```
  So p reaches 1 at the same 540vh of scroll as before. The last 200vh (about 2 screens) holds the final frame with the button. Then the sticky canvas releases, and the FAQ scrolls in.
- Do not touch band data-a/data-b, RAMP, SPEC or hero-motion.js. The comment `in the 640vh hero` becomes `in the 540vh scrub of the 840vh hero`.
- Check: screenshots at scroll 270vh (p .5) and at 540vh match the old p .5 and p 1. At 640vh and 730vh the frame is still the finale with the button. At 760vh the FAQ starts to appear. The button stays clickable through the hold.

---

## 5. Experiment safety (sort.html)

- experiment.js, config.js and game.js are **not edited**. Check the SHA of experiment.js, and diff config.js and game.js against `review/site-v3/` (both must be identical).
- No change to the flag, events, the exposure on Start, PASS_MARK, drawRound, any timing, or the arm difference.
- **P2 visual upgrade for sort.html is CSS plus sort.js only:**
  - Add `class="skin-night"` to its `<body>`. In game.css, restyle the existing ids and classes (`.game-card`, `.pick`, the progress bar, the guide card, the results) in Night Yard. The 3D stage canvas stays as it is.
  - Full viewport: `html.playing` hides nav, title row and footer, and makes the card `100dvh`. Add and remove `playing` in sort.js with a MutationObserver on the card's `data-phase` (or the visible screen). **Do not edit game.js.**
  - **Sounds:** in sort.js, a capture-phase click listener plays `tap` on any `.pick` button and on Start, Next and Continue. It plays the same sound for every click, in both arms, whatever the answer. No `right`, `wrong`, combo, score pop, particles, shake, timer or stars anywhere on sort.html, including the instant_feedback reveal and the results. The results page keeps its current content with new styling only.
  - The mute button may appear. Pause is not added (the game has no timer).
  - Both arms get exactly the same CSS and the same sounds. The skin must not change the guide card's text or visibility, or the reveal's text, content or timing.
- **Imports:** sfx.js, gameshell.js, pile*.js and every new file import none of experiment.js, config.js or game.js. sort.js may import sfx.js. Run `node tools/check-imports.mjs`: pile.html is picked up automatically, because the checker reads every `*.html`.
- **Links:** every page imports links.js. pile.html calls `carryLinks()`, and every scripted navigation uses `withQuery`. The 5.3 check from PLAN-V3 must return `[]` on pile.html and play.html.
- Update EXPERIMENT.md limitations: change "three other games" to "four other games".

---

## 6. Tiers

### P1 (about 2.5 h, shippable on its own)
1. Check the SHA. Write `game.css` (tokens, `.gs`, `.gbtn`, `.gpanel`, HUD pills, overlays, `.gbin`). (30 min)
2. `sfx.js` and `gameshell.js` (enterPlay/exitPlay, pause overlay, shake, burst canvas, popText, stars). (25 min)
3. `pile-layout.js` and `tools/check-pile.mjs`, then `pile-levels.js`. (20 min)
4. `pile.html` and `pile.js`: level select map, level card, countdown, play, mistake card, penalty drop, settle, results, storage. (60 min) **Fallbacks if late:** skip drag (tap and keys only), and skip the arrow key navigation (Tab works anyway).
5. Hub: add the Pile Up hero tile, the Night Yard background and best badges. (15 min)
6. Hero hold (section 4). (5 min)
7. Run check-imports, check-items, check-pile and the SHA. Click through at 375x812 and 1440x900 with `?coach=control`.

### P2 (about 1 h)
8. Apply `.gs` full-viewport play, the HUD pills, `.gbin`-style chunky bin buttons, sfx and the pause overlay to Bin or Not, Odd One Out and Belt Rush. These games may use right/wrong sounds, particles and shake. Keep their rules and timings.
9. sort.html skin (section 5), with neutral sounds only.

### P3 (polish, only if there is time)
10. Daily pile. Hub mini heap art. Screen wipes between hub and game. A second screenshot pass at 375x667 and 768x1024. Dead CSS cleanup.

---

## 7. Acceptance checklist
- [ ] `shasum -a 256 site/assets/js/experiment.js` gives `6d7a0e03…5ccad3c`. config.js and game.js are identical to `review/site-v3/`.
- [ ] `node tools/check-imports.mjs` passes, and `pile.html` is listed with `experiment.js: no`. `node tools/check-items.mjs` and `node tools/check-pile.mjs` pass.
- [ ] Pile Up at 1440x900 and 375x812: play fits without page scroll, and no nav or footer shows. Mouse, touch emulation, keys only, and reduced motion all play level 1 to a clear.
- [ ] A wrong pick shows the reason, pauses the clock, and drops 1 item (2 from level 7). The pile never passes its cap. At cap, -3 s shows instead.
- [ ] No sprite is drawn below the floor line or over a bin. An item entering a bin vanishes behind the bin front, and the lid is always behind it.
- [ ] Stars and the best score persist after reload. Level 2 opens only after level 1 has a star. The hub shows the stars.
- [ ] Mute persists. With sound on, there are no audio errors before the first gesture.
- [ ] Hero: the final beat holds for about 2 screens of scroll. Earlier frames at the same scroll positions match v3.
- [ ] sort.html in both arms: same look, same sounds, no correctness hint outside the instant_feedback reveal and the results. The guide card and reveal are unchanged.
- [ ] Every same-origin link on every page carries `coach=control` when opened with it. No Flagsmith or esm.sh request off sort.html.
- [ ] No console errors. The grep for banned words over `site` returns nothing. No em dashes.
