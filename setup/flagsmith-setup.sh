#!/usr/bin/env bash
# Creates the sorting_coach flag, its variant, three metrics and the experiment.
# Run it AFTER:  flagsmith login   and   flagsmith init --project <p> --environment <env key>
# Safe to run again: anything that already exists is reused, not duplicated.
# This script never reads, writes or prints an admin key or token. The Flagsmith CLI handles those.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT" || exit 1   # flagsmith.json is written by `flagsmith init` in this folder

FLAG="sorting_coach"
VARIANT="instant_feedback"
EXPERIMENT_NAME="Sorting coach: guide first vs instant feedback"
HYPOTHESIS="Giving players instant feedback after each practice item, instead of a rules guide before practice, will increase the share of players who score 8 or more out of 10 on the final round, where nobody gets help."
ID_FILE="$SCRIPT_DIR/.experiment-id"

say()  { printf '%s\n' "$*"; }
step() { printf '\n== %s\n' "$*"; }
die()  { printf '\nProblem: %s\n' "$*" >&2; exit 1; }

# Read JSON on stdin, evaluate a JS expression with the parsed value as `d`, print the result.
# Prints nothing when the result is empty. Exits 3 when stdin is not JSON.
jsn() {
  node -e '
    let s = "";
    process.stdin.on("data", c => s += c).on("end", () => {
      let d;
      try { d = JSON.parse(s); } catch (e) { process.exit(3); }
      const r = (new Function("d", "return (" + process.argv[1] + ")"))(d);
      if (r !== undefined && r !== null && r !== "") console.log(typeof r === "object" ? JSON.stringify(r) : r);
    });
  ' "$1"
}

# ---------------------------------------------------------------- prerequisites
step "Checking prerequisites"

command -v node >/dev/null 2>&1 || die "Node.js is not installed. Install it from https://nodejs.org and run this again."

if ! command -v flagsmith >/dev/null 2>&1; then
  die "The Flagsmith CLI is not installed. Install it with one of:
    brew install Flagsmith/tap/flagsmith
    curl -fsSL https://get.flagsmith.com | sh
  Then run: flagsmith login"
fi

ver_text="$(flagsmith --version 2>&1 || true)"
ver="$(printf '%s' "$ver_text" | grep -Eo '[0-9]+\.[0-9]+\.[0-9]+' | head -n1 || true)"
if [ -z "$ver" ]; then
  say "Warning: could not read the CLI version from: $ver_text"
  say "This script needs Flagsmith CLI v2 or newer."
elif [ "${ver%%.*}" -lt 2 ]; then
  die "Your Flagsmith CLI is version $ver. This script needs v2 or newer. Upgrade it, then run again."
else
  say "Flagsmith CLI $ver found."
fi

if ! flagsmith auth status >/dev/null 2>&1; then
  die "You are not logged in to Flagsmith. Run:  flagsmith login   then run this script again."
fi
say "Logged in."

# The environment key used in API paths. The CLI docs call it the client-side SDK key.
ENV_KEY="${FLAGSMITH_ENVIRONMENT:-}"
if [ -z "$ENV_KEY" ] && [ -f "$REPO_ROOT/flagsmith.json" ]; then
  ENV_KEY="$(node -e '
    try {
      const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
      const pick = (o) => { for (const k of ["environment", "environment_key", "environmentKey"]) if (typeof o[k] === "string") return o[k]; };
      let v = pick(j);
      if (!v) for (const k of Object.keys(j)) if (j[k] && typeof j[k] === "object") { v = pick(j[k]); if (v) break; }
      if (v) console.log(v);
    } catch (e) {}
  ' "$REPO_ROOT/flagsmith.json" 2>/dev/null || true)"
fi
if [ -z "$ENV_KEY" ]; then
  die "No Flagsmith environment is set for this folder.
  Run this from the project folder:  flagsmith init --project <project name> --environment <environment key>
  (or set FLAGSMITH_ENVIRONMENT to the environment key and run this script again)."
fi
say "Environment is set."

API="api/v1/environments/$ENV_KEY"

# Call the admin API. Usage: api <path> [-X METHOD] [--input -]
api() { flagsmith api "$@" 2>&1; }

step "Checking the warehouse"
wh="$(api "$API/warehouse-connections/")"
rc=$?
if [ $rc -ne 0 ]; then
  die "Could not read the warehouse connections for this environment.
  Flagsmith said: $wh
  If this looks like a login problem, run 'flagsmith login' again."
fi
wh_count="$(printf '%s' "$wh" | jsn '(d.results || d).length' || true)"
if [ -z "$wh_count" ] || [ "$wh_count" = "0" ]; then
  die "This environment has no warehouse yet, and experiments need one.
  In the Flagsmith dashboard open: Environment Settings > Warehouse, choose Flagsmith, click Enable, then run this script again."
fi
wh_status="$(printf '%s' "$wh" | jsn '(d.results || d)[0].status' || true)"
say "Warehouse connection found${wh_status:+ (status: $wh_status)}."
say "Note: the first event can take up to a few hours to process before the status shows Connected."

# ---------------------------------------------------------------- flag and variant
step "Flag: $FLAG"
feature_json="$(flagsmith feature get "$FLAG" --json 2>/dev/null)"
if [ $? -eq 0 ] && [ -n "$feature_json" ]; then
  say "Flag $FLAG already exists. Reusing it."
else
  out="$(flagsmith feature create "$FLAG" --value control --enabled 2>&1)" || die "Could not create the flag.
  Flagsmith said: $out"
  say "Created flag $FLAG (value control, enabled)."
  feature_json="$(flagsmith feature get "$FLAG" --json 2>&1)" || die "Created the flag but could not read it back: $feature_json"
fi

# Finds the id of an object whose key (or string value) equals the variant name.
FIND_VARIANT='(function f(o){ if (!o || typeof o !== "object") return; if (o.id != null && (o.key === "'"$VARIANT"'" || o.string_value === "'"$VARIANT"'")) return o.id; for (const k of Object.keys(o)) { const r = f(o[k]); if (r != null) return r; } })(d)'

variant_id="$(printf '%s' "$feature_json" | jsn "$FIND_VARIANT" || true)"
if [ -n "$variant_id" ]; then
  say "Variant $VARIANT already exists. Reusing it."
else
  out="$(flagsmith feature variant add "$FLAG" --value "$VARIANT" --key "$VARIANT" --weight 0 2>&1)" || die "Could not add the variant.
  Flagsmith said: $out
  (If the flag is in a running experiment it is locked. Variants cannot change then.)"
  say "Added variant $VARIANT (key $VARIANT, weight 0)."
  feature_json="$(flagsmith feature get "$FLAG" --json 2>&1)" || die "Could not read the flag back: $feature_json"
  variant_id="$(printf '%s' "$feature_json" | jsn "$FIND_VARIANT" || true)"
fi

flag_id="$(printf '%s' "$feature_json" | jsn 'd.id != null ? d.id : (d.feature && d.feature.id)' || true)"
if [ -z "$flag_id" ] || [ -z "$variant_id" ]; then
  say ""
  say "Flag JSON as the CLI returned it (no secrets in this):"
  say "$feature_json"
  die "Could not find the flag id or the variant id in that output.
  The CLI output shape may differ from what this script expects. Share the JSON above and the script can be adjusted."
fi
say "Flag id: $flag_id. Variant id: $variant_id."

# ---------------------------------------------------------------- metrics
step "Metrics"
metrics_json="$(api "$API/experiment-metrics/")" || die "Could not list metrics.
  Flagsmith said: $metrics_json"

# ensure_metric <name> <aggregation> <event>  -> prints the metric id on the last line
ensure_metric() {
  local name="$1" agg="$2" event="$3" id body out
  id="$(printf '%s' "$metrics_json" | M_NAME="$name" jsn '(d.results || d).find(m => m.name === process.env.M_NAME)?.id' || true)"
  if [ -n "$id" ]; then
    say "Metric \"$name\" already exists (id $id). Reusing it." >&2
    printf '%s' "$id"
    return 0
  fi
  body="$(M_NAME="$name" M_AGG="$agg" M_EVENT="$event" node -e '
    console.log(JSON.stringify({
      name: process.env.M_NAME,
      aggregation: process.env.M_AGG,
      direction: "up",
      definition: { version: 1, event: process.env.M_EVENT },
    }));
  ')"
  out="$(printf '%s' "$body" | api "$API/experiment-metrics/" -X POST --input -)" || {
    say "Could not create metric \"$name\". Flagsmith said: $out" >&2
    return 1
  }
  id="$(printf '%s' "$out" | jsn 'd.id' || true)"
  if [ -z "$id" ]; then
    say "Created metric \"$name\" but could not read its id from: $out" >&2
    return 1
  fi
  say "Created metric \"$name\" ($agg of $event, direction up). Id $id." >&2
  printf '%s' "$id"
}

primary_id="$(ensure_metric "Passed final round" occurrence final_pass)" || die "Metric setup failed (see above)."
score_id="$(ensure_metric "Final score" mean final_complete)"            || die "Metric setup failed (see above)."
guard_id="$(ensure_metric "Finished practice" occurrence practice_complete)" || die "Metric setup failed (see above)."

# ---------------------------------------------------------------- experiment
step "Experiment"
exp_list="$(api "$API/experiments/")" || die "Could not list experiments.
  Flagsmith said: $exp_list"
exp_id="$(printf '%s' "$exp_list" | EXP_NAME="$EXPERIMENT_NAME" jsn '(d.results || d).find(e => e.name === process.env.EXP_NAME)?.id' || true)"
exp_status=""

if [ -n "$exp_id" ]; then
  exp_status="$(printf '%s' "$exp_list" | EXP_NAME="$EXPERIMENT_NAME" jsn '(d.results || d).find(e => e.name === process.env.EXP_NAME)?.status' || true)"
  say "Experiment already exists (id $exp_id${exp_status:+, status $exp_status}). Reusing it."
else
  body="$(F_ID="$flag_id" V_ID="$variant_id" P_ID="$primary_id" \
          E_NAME="$EXPERIMENT_NAME" E_HYP="$HYPOTHESIS" node -e '
    const e = process.env;
    console.log(JSON.stringify({
      feature: Number(e.F_ID),
      name: e.E_NAME,
      hypothesis: e.E_HYP,
      metrics: [
        { metric: Number(e.P_ID), expected_direction: "increase" },
      ],
      experiment_rollout: {
        enabled: true,
        rollout_percentage: 100,
        feature_state_value: { type: "string", value: "control" },
        multivariate_feature_state_values: [
          { multivariate_feature_option: Number(e.V_ID), percentage_allocation: 50 },
        ],
      },
    }));
  ')"
  out="$(printf '%s' "$body" | api "$API/experiments/" -X POST --input -)" || die "Could not create the experiment.
  Flagsmith said: $out"
  exp_id="$(printf '%s' "$out" | jsn 'd.id' || true)"
  [ -n "$exp_id" ] || die "The experiment may have been created, but its id could not be read from: $out"
  exp_status="$(printf '%s' "$out" | jsn 'd.status' || true)"
  say "Created experiment (50/50, 100% rollout, primary metric Passed final round)."
fi

printf '%s\n' "$exp_id" > "$ID_FILE"
say ""
say "EXPERIMENT ID: $exp_id"
say "(saved to setup/.experiment-id for results.sh)"

# ---------------------------------------------------------------- start (asks first)
case "$(printf '%s' "$exp_status" | tr '[:upper:]' '[:lower:]')" in
  running|started)
    say ""
    say "The experiment is already running. Nothing more to do here."
    exit 0 ;;
  ended|stopped|finished|completed)
    say ""
    say "The experiment has already ended. It cannot be restarted. Create a new one if you need to."
    exit 0 ;;
esac

say ""
say "STOP AND CHECK BEFORE STARTING"
say "  Starting LOCKS the flag $FLAG and its variants until the experiment ends."
say "  An ended experiment cannot be restarted."
say "  Make sure the website is deployed and sends the events first."
printf 'Start the experiment now? [y/N] '
answer=""
if [ -t 0 ]; then
  read -r answer
elif (: < /dev/tty) 2>/dev/null; then
  read -r answer < /dev/tty
else
  read -r answer || answer=""   # input piped in (for example from a test)
fi

case "$answer" in
  y|Y|yes|YES|Yes) ;;
  *)
    say ""
    say "Not started. When you are ready, start it from the dashboard or run this script again."
    say "Open: https://app.flagsmith.com (Experiments page)"
    exit 0 ;;
esac

out="$(api "$API/experiments/$exp_id/start/" -X POST)" || die "Could not start the experiment.
  Flagsmith said: $out"
new_status="$(printf '%s' "$out" | jsn 'd.status' || true)"
say ""
say "Started${new_status:+. Status: $new_status}."
say "Next: play the site once, or run the simulator, then run setup/results.sh."
