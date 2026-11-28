// Simulated traffic for the sorting_coach experiment.
// Identities start with "sim_". Pass rates are programmed, so any "winner"
// found with this script only reflects the odds typed in below.
//
// Usage:
//   FLAGSMITH_SERVER_KEY=... node simulate.mjs [--n 400] [--pass-control 0.45] [--pass-feedback 0.62]
//   node simulate.mjs --dry-run        (no key needed, sends nothing)

import { randomBytes, randomInt } from 'node:crypto';
import { parseArgs } from 'node:util';

const FLAG = 'sorting_coach';
const PRACTICE_RATE = { control: 0.95, instant_feedback: 0.93 };
const BATCH_SIZE = 10;

function fail(message) {
  console.error(`\nProblem: ${message}\n`);
  process.exit(1);
}

let args;
try {
  args = parseArgs({
    options: {
      n: { type: 'string', default: '400' },
      'pass-control': { type: 'string', default: '0.45' },
      'pass-feedback': { type: 'string', default: '0.62' },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  }).values;
} catch (err) {
  fail(`${err.message}. Try: node simulate.mjs --help`);
}

if (args.help) {
  console.log(`Simulated visitors for the ${FLAG} experiment.

Options:
  --n <number>             visitors to simulate (default 400)
  --pass-control <0-1>     share of control visitors who score 8+ (default 0.45)
  --pass-feedback <0-1>    share of instant_feedback visitors who score 8+ (default 0.62)
  --dry-run                print the plan only. Needs no key. Sends nothing.

Environment:
  FLAGSMITH_SERVER_KEY     the SERVER-side environment key (never printed)`);
  process.exit(0);
}

const n = Number(args.n);
const passControl = Number(args['pass-control']);
const passFeedback = Number(args['pass-feedback']);
if (!Number.isInteger(n) || n < 1 || n > 100000) fail('--n must be a whole number from 1 to 100000.');
for (const [name, v] of [['--pass-control', passControl], ['--pass-feedback', passFeedback]]) {
  if (!Number.isFinite(v) || v < 0 || v > 1) fail(`${name} must be a number from 0 to 1.`);
}

// Odds are per visitor who presses Start. A visitor must finish practice to
// reach the final, so the chance to pass the final once there is
// pass-rate / practice-rate. That makes the pass share among all starters match
// the programmed number.
const odds = {
  control: { pass: passControl, practice: PRACTICE_RATE.control },
  instant_feedback: { pass: passFeedback, practice: PRACTICE_RATE.instant_feedback },
};
for (const [variant, o] of Object.entries(odds)) {
  if (o.pass > o.practice) {
    fail(`The pass rate for ${variant} (${o.pass}) cannot be higher than its practice completion rate (${o.practice}).`);
  }
}

const pct = (x) => `${(x * 100).toFixed(1)}%`;

function banner() {
  const bar = '='.repeat(60);
  console.log(`\n${bar}\n   SIMULATED TRAFFIC\n   These visitors are fake. Their ids start with "sim_".\n   Results from this script only reflect the odds below.\n${bar}`);
  console.log(`Flag:                ${FLAG}`);
  console.log(`Visitors:            ${n}`);
  console.log(`Programmed odds (share of starters who score 8 or more):`);
  console.log(`  control            ${pct(passControl)}   (finishes practice ${pct(PRACTICE_RATE.control)})`);
  console.log(`  instant_feedback   ${pct(passFeedback)}   (finishes practice ${pct(PRACTICE_RATE.instant_feedback)})`);
  console.log(`Events per visitor:  game_start, practice_complete, final_complete, final_pass\n`);
}

banner();

if (args['dry-run']) {
  console.log('DRY RUN: no key needed and nothing is sent.');
  console.log(`Plan: ${Math.ceil(n / BATCH_SIZE)} batches of up to ${BATCH_SIZE} visitors.`);
  console.log(`For each visitor: make an id like sim_${randomBytes(8).toString('hex')},`);
  console.log(`  ask Flagsmith for the ${FLAG} flag (this records the exposure),`);
  console.log('  send the four events following the odds above, then flush and close.');
  console.log('The experiment must be STARTED in Flagsmith, or exposures are not recorded.');
  process.exit(0);
}

const key = process.env.FLAGSMITH_SERVER_KEY;
if (!key) {
  fail(`FLAGSMITH_SERVER_KEY is not set.
Use the SERVER-side environment key (Environment Settings > SDK Keys), not the client-side one.
Example:  FLAGSMITH_SERVER_KEY=... node simulate.mjs
To preview without a key:  node simulate.mjs --dry-run`);
}

const { Flagsmith } = await import('@flagsmith/nodejs');
const flagsmith = new Flagsmith({ environmentKey: key, enableEvents: true });

const tally = {
  control: { visitors: 0, practice: 0, finals: 0, passes: 0, scoreSum: 0 },
  instant_feedback: { visitors: 0, practice: 0, finals: 0, passes: 0, scoreSum: 0 },
};
let errors = 0;
let outsideExperiment = 0;

function chance(p) {
  return randomInt(0, 1_000_000) < p * 1_000_000;
}

// Pick from weighted score options.
function pickScore(options) {
  const total = options.reduce((s, o) => s + o[1], 0);
  let r = randomInt(0, total * 1000) / 1000;
  for (const [score, w] of options) {
    if (r < w) return score;
    r -= w;
  }
  return options[options.length - 1][0];
}
const PASS_SCORES = [[8, 45], [9, 35], [10, 20]];
const FAIL_SCORES = [[2, 3], [3, 7], [4, 12], [5, 20], [6, 28], [7, 30]];

async function visitor() {
  const id = `sim_${randomBytes(8).toString('hex')}`;
  try {
    const flag = await flagsmith.getExperimentFlag(FLAG, id);
    const variant = flag.enabled && flag.value === 'instant_feedback' ? 'instant_feedback' : 'control';
    if (!flag.experiment?.inExperiment) outsideExperiment += 1;
    const t = tally[variant];
    const o = odds[variant];
    t.visitors += 1;

    flagsmith.trackEvent('game_start', { identifier: id });
    if (!chance(o.practice)) return;
    flagsmith.trackEvent('practice_complete', { identifier: id });
    t.practice += 1;

    const passes = chance(o.pass / o.practice);
    const score = passes ? pickScore(PASS_SCORES) : pickScore(FAIL_SCORES);
    flagsmith.trackEvent('final_complete', { identifier: id, value: score });
    t.finals += 1;
    t.scoreSum += score;
    if (score >= 8) {
      flagsmith.trackEvent('final_pass', { identifier: id });
      t.passes += 1;
    }
  } catch (err) {
    errors += 1;
    if (errors <= 3) console.error(`Visitor ${id} failed: ${err.message}`);
  }
}

console.log('Sending...');
for (let done = 0; done < n; done += BATCH_SIZE) {
  const size = Math.min(BATCH_SIZE, n - done);
  await Promise.all(Array.from({ length: size }, visitor));
  await flagsmith.flushEvents();
  process.stdout.write(`\r  ${Math.min(done + size, n)} / ${n} visitors`);
}
process.stdout.write('\n');

await flagsmith.close();

console.log('\nLocal tally (what this script sent, not what Flagsmith computed):');
console.log('variant            visitors  finished practice  final pass  pass share  mean score');
for (const [variant, t] of Object.entries(tally)) {
  const share = t.visitors ? pct(t.passes / t.visitors) : 'n/a';
  const mean = t.finals ? (t.scoreSum / t.finals).toFixed(2) : 'n/a';
  console.log(
    `${variant.padEnd(18)} ${String(t.visitors).padStart(8)}  ${String(t.practice).padStart(17)}  ${String(t.passes).padStart(10)}  ${share.padStart(10)}  ${String(mean).padStart(10)}`,
  );
}
if (errors) console.log(`\nWarning: ${errors} visitors hit an error.`);
if (outsideExperiment) {
  console.log(`\nWarning: ${outsideExperiment} visitors got the default flag. Is the experiment started, and is the rollout 100%?`);
}
console.log('\nReminder: this was SIMULATED TRAFFIC. A winner here only reflects the programmed odds.');
console.log('Wait about a minute, then run setup/results.sh to refresh the results in Flagsmith.');
