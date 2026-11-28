#!/usr/bin/env bash
# Refreshes the experiment results in Flagsmith, then prints them.
# Usage:  setup/results.sh [experiment id] [--raw]
# The id defaults to the one saved by flagsmith-setup.sh.
# Flagsmith allows a refresh at most once every 5 minutes.
# This script never reads or prints an admin key or token.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT" || exit 1

die() { printf '\nProblem: %s\n' "$*" >&2; exit 1; }

EXP_ID=""
RAW=""
for a in "$@"; do
  case "$a" in
    --raw) RAW="--raw" ;;
    -h|--help) sed -n '2,6p' "$0"; exit 0 ;;
    *) EXP_ID="$a" ;;
  esac
done
[ -n "$EXP_ID" ] || { [ -f "$SCRIPT_DIR/.experiment-id" ] && EXP_ID="$(tr -d '[:space:]' < "$SCRIPT_DIR/.experiment-id")"; }
[ -n "$EXP_ID" ] || die "No experiment id. Run setup/flagsmith-setup.sh first, or pass the id: setup/results.sh 123"
case "$EXP_ID" in *[!0-9]*) die "The experiment id should be a number, got: $EXP_ID" ;; esac

command -v node >/dev/null 2>&1 || die "Node.js is not installed. Install it from https://nodejs.org."
command -v flagsmith >/dev/null 2>&1 || die "The Flagsmith CLI is not installed. Run: brew install Flagsmith/tap/flagsmith"
flagsmith auth status >/dev/null 2>&1 || die "You are not logged in. Run: flagsmith login"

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
[ -n "$ENV_KEY" ] || die "No Flagsmith environment is set. Run: flagsmith init --project <project> --environment <environment key>"

API="api/v1/environments/$ENV_KEY/experiments/$EXP_ID"

echo "Refreshing results for experiment $EXP_ID ..."
if out="$(flagsmith api "$API/results/refresh/" -X POST 2>&1)"; then
  echo "Refresh requested."
else
  echo "Could not refresh (Flagsmith allows one refresh every 5 minutes). Showing the latest results instead."
  echo "Flagsmith said: $out"
fi

res="$(flagsmith api "$API/results/" 2>&1)" || die "Could not fetch the results.
  Flagsmith said: $res"

printf '%s' "$res" | node "$SCRIPT_DIR/print-results.mjs" $RAW
