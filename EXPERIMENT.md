# The experiment: guide first or tips as you go?

This page explains the one experiment behind Trash or Treasure. It is built for Toggle Wars, Track 1.

## Question

Do people learn to sort waste better from a rules guide up front, or from instant feedback after each choice?

## Hypothesis

> Giving players instant feedback after each practice item, instead of a rules guide before practice, will increase the share of players who score 8 or more out of 10 on the final round, where nobody gets help.

## Why this metric

The primary metric is the share of players who pass the final round (8 or more out of 10).

- It fires within about two minutes of pressing Start. We do not have to wait days for a result.
- It measures learning, not liking. The final round uses 10 items that the player did not see in practice, and nobody gets help on them.
- It is a clean yes or no per player, which suits an occurrence metric.

## The two versions

| Version | Flag value | What the player sees |
| --- | --- | --- |
| Guide first (control) | `control` | A guide card with the sorting rules, then 8 practice items with no feedback. |
| Tips as you go | `instant_feedback` | No guide. After each practice item, a right or wrong reveal with a one-line reason. |

## What stays identical

- The same way of drawing items, from the same pool of 76. The draw happens before the version is known.
- Every round has 8 practice items (2 per bin, 4 tricky) and 10 final items (3 Recycle, 2 Compost, 2 Trash, 3 Drop-off, 4 tricky).
- The same final round with no help.
- No timer in either version.
- The same look and the same tap sound. No sound or effect in the sorting game depends on whether an answer is right.

After the final round everyone sees their score and every answer with its reason. Only the teaching method differs.

## Limitations

- Items are drawn at random for each player from a pool of 76, with the same method for both versions: 8 practice items (2 per bin, 4 tricky) and 10 final items (3, 2, 2, 3 by bin, 4 tricky). The final round never repeats a practice item or an item named on the guide card.
- Players get different items, so some rounds are harder than others. The fixed number of tricky items limits this but does not remove it. Some items also come up more often than others, in the same way for both versions.
- The site also has four other games that show the right bins. They send nothing, but a player who plays them first may already know some answers. This applies to both versions equally, and may shrink the gap between them.
- Only the first live round started in a browser is counted. Clearing browser data or switching browsers gets around this.
- Items became random on Nov 28, 2026, before the site was published. The flag, events and metric did not change. The simulator does not use items, so its programmed odds are unchanged.

## Flag and events

- Flag: `sorting_coach`, multivariate, enabled. Control value `control`. Variation value and key `instant_feedback`. Split 50/50, rollout 100%.
- Exposure: the site asks Flagsmith for the flag when the player presses Start, so only people who play are counted.
- Identity: a random ID like `v_` plus 16 hex characters. The same ID is used for exposure and events. No names, no emails.

Events (the names are case-sensitive):

| Event | When it fires |
| --- | --- |
| `game_start` | The player presses Start. |
| `practice_complete` | After practice item 8. |
| `final_complete` | After the final round. Its value is the score, 0 to 10. |
| `final_pass` | Only when the score is 8 or more. |

## Metrics

| Role | Name | Aggregation | Event | Direction |
| --- | --- | --- | --- | --- |
| Primary | Passed final round | occurrence | `final_pass` | up |

The experiment is judged on this one metric. We also saved two other metrics in Flagsmith, Final score and Finished practice, but they are not attached to this experiment. The game still sends their events.

Because the metric counts everyone who entered, a player who quits during practice counts as not passing.

## Sample size

We want to detect a rise from 45% to 62% (a lift of 17 points) with 80% power and a 5% two-sided significance level. The standard two-proportion formula, per arm:

```
n = ( z_a * sqrt(2 * p_bar * (1 - p_bar))  +  z_b * sqrt(p1(1 - p1) + p2(1 - p2)) )^2 / (p1 - p2)^2
```

Inputs:

- p1 = 0.45 (control), p2 = 0.62 (variation), p_bar = 0.535
- z_a = 1.96 (5% two-sided), z_b = 0.84 (80% power)

Working:

- 1.96 * sqrt(2 * 0.535 * 0.465) = 1.96 * 0.7054 = 1.383
- 0.84 * sqrt(0.2475 + 0.2356) = 0.84 * 0.6951 = 0.585
- (1.383 + 0.585)^2 = 3.871
- 3.871 / 0.17^2 = 3.871 / 0.0289 = 133.9

**About 134 players per arm, so about 268 in total.** The results below use 2,000 simulated visitors, which is well above this.

Flagsmith has its own floor. It shows "collecting data" until each arm has at least 50 identities and 5 conversions. Flagsmith uses a Bayesian engine, so its win probability is not the same thing as the frequentist power calculation above. We use the calculation to plan how much traffic to collect, and Flagsmith to read the result.

## Simulated traffic and real traffic

We expect few real players, so we also send simulated traffic from `simulate/`.

- Simulated identities start with `sim_`. Real ones start with `v_`.
- The pass rates are programmed: 45% for control, 62% for instant feedback. Practice completion is programmed too: 95% and 93%.
- The script prints those odds every time it runs.

A simulated winner only reflects the odds we typed in. It shows that the pipeline works from flag to event to metric to result. It does not show that instant feedback teaches better. Only real players can show that. Flagsmith's results combine all identities, so we state the mix of real and simulated players next to any result.

## Results

**All traffic here is SIMULATED: 2,000 simulated visitors and 0 real players.**

These are Flagsmith's results for the experiment `sorting_coach_v2` (flag `sorting_coach`), as of Nov 29, 2026, 01:10 UTC (Nov 28 in US Central time).

![Flagsmith experiment results](docs/flagsmith-results.png)

| Version | Exposures | Passed final round | Programmed odds |
| --- | --- | --- | --- |
| `control` | 987 | 41.8% | 45% |
| `instant_feedback` | 1,013 | 61.8% | 62% |

- **Lift versus control:** +47.7%. This is a relative lift. In percentage points, the gap is 20.0 (41.8% to 61.8%).
- **95% credible interval for the lift:** 34.7% to 60.7%.
- **Chance to be best:** over 99% for `instant_feedback`, under 1% for `control`.

**Check against the simulator.** We sent a test run of 150 and then a run of 1,850. The script counted 413 of 987 passing in `control` and 626 of 1,013 in `instant_feedback`. Flagsmith's exposures and pass rates match these counts.

**What this shows.** The flag, exposures, events, metric and Flagsmith's analysis work together. **It does not show that instant feedback teaches better.** We programmed the odds, so the winner is the one we built into the traffic.

**Decision:** do not roll out a winner based on simulated traffic. Keep testing with real players.

### The first experiment

We started a first experiment on the same flag on Nov 27 and sent 400 simulated visitors to it. When we checked on Nov 28, its results screen showed no data. We did not find the cause. We made a second experiment, `sorting_coach_v2`, and sent new traffic. None of the 400 are in the numbers above.

## What we would do next

- Run it again with real players only, with no simulated traffic mixed in.
- Test a middle version: a short guide plus instant feedback.
- Test whether the effect holds after a day, by asking returning players to sort new items.
- Add a practice completion metric, to check whether one version makes more people quit.
- Roll out the winner by ending the experiment and choosing it, so the flag default becomes the winning version.
