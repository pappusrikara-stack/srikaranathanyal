// Flagsmith client-side environment keys are public by design. Paste yours here.
export const FLAGSMITH_CLIENT_KEY = 'T8PUBCeEU2kkwPs87aDPTE';
export const FLAG = 'sorting_coach';
export const SDK_URL = 'https://esm.sh/@flagsmith/flagsmith@12.4.0';
export const TIMEOUT_MS = 4000;
export const PASS_MARK = 8;
export const VISITOR_KEY = 'tot_visitor_id';

export const VERSIONS = {
  control: { label: 'Guide first', blurb: 'A quick guide before practice, no feedback while you practice.' },
  instant_feedback: { label: 'Tips as you go', blurb: 'No guide. A right or wrong reveal with a one-line reason after each practice item.' }
};

import { BINS as B, drawRound } from './items.js';
export const BINS = B;
const round = drawRound();
export const PRACTICE = round.practice;
export const FINAL = round.final;
