# Trash or Treasure?

A small sorting game that teaches you which bin an item goes in, in about two minutes. It also runs a real A/B test, with Flagsmith Experimentation, on the best way to teach that.

Built for Toggle Wars (WeMakeDevs x Flagsmith), Track 1.

- Live demo: `[link coming soon]`
- Demo video: `[link coming soon]`
- The experiment write-up: [EXPERIMENT.md](EXPERIMENT.md)
- Results on **simulated traffic** (2,000 simulated visitors, 0 real players): 41.8% passed with the guide and 61.8% with instant feedback. We programmed the odds, so this tests the setup, not which way teaches better.

## The games

- **Can you sort it?** The sorting game. This is the only one in the experiment.
- **Pile Up** is a timed game with 10 levels and a daily pile. A wrong pick drops another item on the heap.
- **Belt Rush, Bin or Not and Odd One Out** are quick practice games.
- Pile Up and the three quick games send nothing to Flagsmith.

The games draw from 76 items.

## The experiment in one line

Do people learn to sort waste better from a rules guide up front, or from instant feedback after each choice? We count who scores 8 or more out of 10 on a final round with no help.

## How Flagsmith is used

- **Flag:** `sorting_coach` is a multivariate flag. The value `control` is the guide version. The value `instant_feedback` is the tips-as-you-go version. The split is 50/50 with a 100% rollout.
- **Exposure:** the site asks Flagsmith for the flag when the player presses Start. That call records the exposure, so only people who play are counted.
- **Events:** `game_start`, `practice_complete`, `final_complete` (with the score as its value) and `final_pass` (only for scores of 8 or more). The same random ID is used for the flag and for every event.
- **Metric:** Passed final round (occurrence of `final_pass`, higher is better). It is the one metric attached to the experiment.
- **Experiment:** one experiment on `sorting_coach` with the hypothesis in EXPERIMENT.md. Flagsmith computes lift, a credible interval and the chance to beat control.

## Setup, in order

You need Node.js and a free Flagsmith account.

1. **Make a Flagsmith account** at https://app.flagsmith.com and create a project with an environment.
2. **Enable the warehouse.** In the dashboard open Environment Settings, then Warehouse. Choose Flagsmith, click Enable, and confirm. Experiments need this. The first event can take up to a few hours to process.
3. **Install the CLI, log in and bind this folder.** Flagsmith CLI v2 or newer is required.
   ```
   brew install Flagsmith/tap/flagsmith
   flagsmith login
   flagsmith init --project <your project> --environment <your environment key>
   ```
   If you do not use Homebrew, install with `curl -fsSL https://get.flagsmith.com | sh`. Run `flagsmith init` from this folder (`trash-or-treasure/`).
4. **Run the setup script.**
   ```
   bash setup/flagsmith-setup.sh
   ```
   It creates the flag, the variant, the metrics and the experiment, with Passed final round as the experiment's metric. You can also do this in the dashboard, which is how our live experiment was made. The script prints the experiment id. It is safe to run again. It asks "Start the experiment now? [y/N]" before starting, because starting locks the flag. Say no until the site is live.
5. **Put the client-side environment key in the site config.** Copy the client-side key from Environment Settings, then SDK Keys. Paste it in `site/assets/js/config.js`. The client key is meant to be public. Never put the server key in the site.
6. **Serve the site.**
   ```
   npx http-server site
   ```
   Open the address it prints. To test without joining the experiment, use the demo override below.
7. **Optional: send simulated traffic.** This uses the SERVER-side key. Start the experiment first, or exposures are not recorded.
   ```
   cd simulate
   npm install
   node simulate.mjs --dry-run                       # preview, needs no key
   FLAGSMITH_SERVER_KEY=<server key> node simulate.mjs --n 400
   ```
   Options: `--n` (default 400), `--pass-control` (default 0.45), `--pass-feedback` (default 0.62). Simulated visitors have ids that start with `sim_`. The script prints a SIMULATED TRAFFIC banner and its programmed odds.
8. **Read the results.** Wait about a minute after sending traffic.
   ```
   bash setup/results.sh
   ```
   It asks Flagsmith to refresh the results (allowed once every 5 minutes) and prints them. Add `--raw` for the full JSON. The dashboard has the full view.

## Demo override

Add `?coach=control` or `?coach=instant_feedback` to the URL to force a version, for example when recording a demo. In this mode the page sends no exposure and no events, and shows a small "Demo mode, not counted" chip.

If the Flagsmith key is missing or the SDK fails, the game still works on `control`, sends nothing, and shows "Offline mode, not counted".

## Simulated traffic is labelled

Simulated visitors follow odds we programmed. A winner on simulated traffic only reflects those odds. It proves the pipeline works. It does not prove that one way of teaching is better. Flagsmith combines all identities, so we state the mix of real and simulated players next to any result.

## Privacy

The site stores one random ID in your browser (`tot_visitor_id`). It collects that ID and the four game events. No names, no emails, no accounts.

## Project structure

```
trash-or-treasure/
  docs/                  screenshot of the Flagsmith results
  site/                  the website (static files)
    dev/collide.html     checks that 3D items never pass through bins or lids
  tools/                 checks for the item pool, the pile layout and which pages load the experiment
  setup/
    flagsmith-setup.sh   creates the flag, metrics and experiment
    results.sh           refreshes and prints the results
    print-results.mjs    formats the results for the terminal
  simulate/
    simulate.mjs         simulated visitors (server key, --dry-run available)
    package.json
  DESIGN.md              the design brief
  REDESIGN.md            the redesign plan
  PLAN-V3.md             the games page and item pool plan
  PLAN-V4.md             the game design and Pile Up plan
  EXPERIMENT.md          the experiment write-up
  DEMO.md                the demo video script
  SUBMIT.md              the submission checklist
  README.md
  netlify.toml           tells Netlify to publish the site/ folder
```

## Credits

Built for Toggle Wars by WeMakeDevs and Flagsmith. Sorting rules follow common US curbside programs. Your town may differ, so check your local guide.
