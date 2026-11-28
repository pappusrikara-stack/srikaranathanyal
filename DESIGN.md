# Trash or Treasure? Design and Experiment Brief

Hackathon: Toggle Wars (WeMakeDevs x Flagsmith), Track 1 "Test Something Real".
Judged on: one experiment done well, clear hypothesis, versions behind a flag, a metric from real events, results you can explain. Overall: use of Flagsmith, impact, creativity, demo video.
Deadline: Sun Nov 29, 2026, 8:00 PM IST (8:30 AM US Central).

## 1. Premise

Every item has a right bin. Most people guess. This site teaches you to see the right bin in about two minutes, and it runs a real A/B test on the best way to teach that.

## 2. The experiment (the heart of the project)

- **Question:** Do people learn to sort waste better from a rules guide up front, or from instant feedback after each choice?
- **Hypothesis (verbatim):** "Giving players instant feedback after each practice item, instead of a rules guide before practice, will increase the share of players who score 8 or more out of 10 on the final round, where nobody gets help."
- **Flag:** `sorting_coach` (multivariate, enabled)
  - control value: `control` = the guide version (guide card first, no feedback during practice)
  - variation: value `instant_feedback`, key `instant_feedback` = no guide, a right/wrong reveal with a one-line reason after each practice item
  - split 50/50, rollout 100%
- **Same for both versions:** the same random draw from a pool of 76 items, made before the version is known (8 practice: 2 per bin, 4 tricky; 10 final: 3, 2, 2, 3 by bin, 4 tricky), the same final round with no help, no timer. See PLAN-V3.md.
- **Events (case-sensitive, same identity for exposure and events):**
  - `game_start` fires when the player presses Start (early-firing, everyone in the game sends it)
  - `practice_complete` after practice item 8
  - `final_complete` with `value` = final score 0 to 10
  - `final_pass` only when final score is 8 or more
- **Metrics in Flagsmith** (only the primary one is attached to the live experiment, id 1528):
  - Primary: `Passed final round`, aggregation occurrence, event `final_pass`, direction up
  - Secondary: `Final score`, aggregation mean, event `final_complete`, direction up
  - Guardrail: `Finished practice`, aggregation occurrence, event `practice_complete`, direction up (the guide version should not make people quit)
- **Exposure:** `getExperimentFlag('sorting_coach')` is called when the player presses Start, so only people who actually play are counted.
- **Identity:** a random ID stored in localStorage key `tot_visitor_id`, format `v_` + 16 random hex chars. No names, no emails.
- **Demo override:** `?coach=control` or `?coach=instant_feedback` forces a version for recording the demo video. When forced, the page sends NO exposure and NO events, and shows a small "Demo mode, not counted" chip.
- **Offline fallback:** if the Flagsmith client key is missing or the SDK fails, the game still works on `control`, sends nothing, and shows "Offline mode, not counted".
- **Simulated traffic:** allowed by the rules. It lives in `simulate/`, uses identities prefixed `sim_`, and its programmed pass rates are printed and documented. A winner on simulated traffic only reflects the odds we programmed; we say so everywhere.

> Update, Nov 28: PLAN-V3.md replaces the fixed item lists in section 3 and the page layout in sections 6 and 7. The live items are in `site/assets/js/items.js`.

## 3. Sorting rules (common US curbside programs; site says "your town may differ")

Bins: **Recycle** (blue), **Compost** (green, "if your area collects it"), **Trash** (gray), **Drop-off** (red, special collection or store drop-off).

Practice (in order):
1. Aluminum soda can: Recycle. "Empty it and toss it in. Aluminum recycles again and again."
2. Plastic grocery bag: Drop-off. "Bags tangle sorting machines. Take them back to a store drop-off bin."
3. Banana peel: Compost. "Food scraps belong in compost."
4. AA battery: Drop-off. "Batteries can spark fires in garbage trucks. Take them to a drop-off."
5. Flattened cardboard box: Recycle. "Flatten it and keep it dry."
6. Foam takeout box: Trash. "Most curbside programs can't take foam."
7. Glass jar: Recycle. "Empty and rinse it. The lid can go in too in most towns."
8. Used paper napkin: Compost. "Dirty paper can't be recycled, but it can be composted."

Final round (new items, no help):
1. Steel soup can: Recycle
2. Bubble wrap: Drop-off
3. Apple core: Compost
4. Old phone: Drop-off
5. Cereal box: Recycle
6. Chip bag: Trash
7. Empty plastic water bottle: Recycle
8. Coffee grounds: Compost
9. Paper coffee cup: Trash
10. Twisty CFL light bulb: Drop-off

After the final round, everyone sees their score and every answer with its reason (the learning payoff for both versions).

## 4. Palette (a bright, toy-like daylight sorting world; deliberately not a dark cinematic look)

```css
:root{
  --canvas:#eef2ea;       /* soft morning paper-green, never pure white */
  --panel:#ffffff;
  --panel-tint:#e3eadf;
  --ink:#13261f;          /* text-primary */
  --ink-2:#3f5249;        /* text-secondary, check 4.5:1 on canvas */
  --accent:#1f5eff;       /* recycle-bin blue: CTA and rare emphasis */
  --accent-hover:#1546c9;
  --accent-muted:#1f5eff33;
  --bin-recycle:#1f5eff;
  --bin-compost:#2e9a4f;
  --bin-trash:#5b636b;
  --bin-dropoff:#e2463a;
}
```

## 5. Type

- Display: Bricolage Grotesque 700 and 800
- Body: Atkinson Hyperlegible 400 and 700
- Mono labels: JetBrains Mono 500
Google Fonts, trimmed to those weights, with preconnect.

## 6. Hero: a real-time 3D scroll scene (Three.js, no video)

Hand-built low-poly toy models from Three.js geometry (lathe for bottle and jar, cylinders for cans and battery, boxes for cardboard, a crumpled shape for the bag, a curved peel). Soft daylight, gentle shadows, rounded and friendly, the bin colors above.

The journey is driven by scroll progress (0 to 1) and is fully reversible. Motion agrees with the scroll: things fall DOWN.
- 0.00 to 0.25: a calm sky. Five items hang in the air, slowly turning (alive, never frozen).
- 0.25 to 0.55: the camera descends with them as they tumble down.
- 0.55 to 0.80: they land on a moving conveyor belt.
- 0.80 to 1.00: each item drops into its correct colored bin. The scene settles on the four bins in a row, items inside, camera at rest. This resting frame is where the page settles.

Hero copy (verbatim, one caption band each, placed left of the action, which stays center-right):
1. "Trash or treasure?" / sub: "Most things you throw away have a right place to go."
2. "A can. A bag. A battery. They all look like trash."
3. "One wrong item can send a whole load of recycling to the landfill."
4. Settle: "Learn to sort it right in two minutes." / button: "Play the sorting game"

Static hero (phones, reduced motion, the five gates): render the settled bins frame once, no scroll binding, with:
"Trash or treasure?" / "Learn which bin is right in about two minutes." / button "Play the sorting game".

## 7. Below the hero, in order

1. **The four bins** (a bin card each, with what goes in it). Heading: "Four bins. One right answer each."
2. **The game** (the one interactive moment). Heading: "Can you sort it?" Start screen, practice (8), final (10), results.
3. **The experiment, in the open.** Heading: "This page is running an experiment." Body: "Half of players get a quick guide before practice. Half get tips after each choice instead. Then everyone takes the same final round with no help. We count who scores 8 or more out of 10." Shows "Your version: Guide first" or "Your version: Tips as you go", the random ID, and "Powered by Flagsmith". Plus a small explainer of the flag, the events, and where results live.
4. **FAQ:** Why does my town have different rules? Is my data collected? (Only a random ID and game events.) Why compost "if your area collects it"? What happens to my score?
5. **Footer:** "Rules follow common US curbside programs. Check your local guide." Built for Toggle Wars. Link to the GitHub repo (placeholder `#`).

## 8. Copy gate

Every line above ships verbatim. Zero em dashes anywhere in the site. None of: leverage, seamless, empower, unlock, robust, actionable, data-driven, solutions, testament, landscape, delve, elevate.
