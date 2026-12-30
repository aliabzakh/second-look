import { CAUSES, type Belief, type Cause, type Option, type Question } from "./types.ts";

/** Below this lead over the runner-up, the tool says it can't tell and asks. */
export const CLEAR_LEAD = 0.35;

const map = (f: (c: Cause) => number): Belief => ({
  wear: f("wear"),
  damage: f("damage"),
  maintenance: f("maintenance"),
});

/** Scales any three scores so they sum to 1. A small floor keeps every cause possible. */
export function normalise(raw: Belief, floor = 0.01): Belief {
  const safe = map((c) => Math.max(Number.isFinite(raw[c]) ? raw[c] : 0, 0) + floor);
  const total = safe.wear + safe.damage + safe.maintenance;
  return map((c) => safe[c] / total);
}

export function ranked(b: Belief): Cause[] {
  return [...CAUSES].sort((x, y) => b[y] - b[x]);
}

export const lead = (b: Belief) => {
  const [first, second] = ranked(b);
  return b[first!] - b[second!];
};

export const isClear = (b: Belief) => lead(b) >= CLEAR_LEAD;

/** Bayes' rule: what we should believe once this answer is given. */
export function afterAnswer(b: Belief, option: Option): Belief {
  return normalise(map((c) => b[c] * option.likelihood[c]), 0.001);
}

/** How unsure we are, in bits. 0 is certain, 1.58 is a three-way tie. */
export function doubt(b: Belief): number {
  return -CAUSES.reduce((sum, c) => (b[c] > 0 ? sum + b[c] * Math.log2(b[c]) : sum), 0);
}

/** How likely each answer is, given what we believe now. */
export function answerOdds(b: Belief, options: Option[]): number[] {
  const raw = options.map((o) => CAUSES.reduce((s, c) => s + b[c] * o.likelihood[c], 0));
  const total = raw.reduce((s, x) => s + x, 0);
  return raw.map((x) => (total > 0 ? x / total : 1 / options.length));
}

/**
 * Makes each cause's answer odds sum to 1 across the options, so the numbers
 * the AI gives can be used as probabilities.
 */
export function tidyOptions(options: Option[]): Option[] {
  const sums = map((c) => options.reduce((s, o) => s + Math.max(o.likelihood[c], 0) + 0.01, 0));
  return options.map((o) => ({
    ...o,
    likelihood: map((c) => (Math.max(o.likelihood[c], 0) + 0.01) / sums[c]),
  }));
}

/** Expected information gain: how much doubt this question should remove, on average. */
export function worthAsking(b: Belief, q: Question): number {
  const options = tidyOptions(q.options);
  const odds = answerOdds(b, options);
  const left = options.reduce((s, o, i) => s + odds[i]! * doubt(afterAnswer(b, o)), 0);
  return Math.max(doubt(b) - left, 0);
}

/** Picks the question that should settle the most. */
export function bestQuestion(b: Belief, candidates: Question[]): Question | null {
  const usable = candidates
    .filter((q) => q.options.length >= 2)
    .map((q) => ({ ...q, options: tidyOptions(q.options) }))
    .map((q) => ({ q, gain: worthAsking(b, q) }))
    .sort((x, y) => y.gain - x.gain);
  return usable[0] && usable[0].gain > 0.02 ? usable[0].q : null;
}

/** Where a belief sits inside a triangle whose corners are the three causes. */
export function place(b: Belief, corners: Record<Cause, [number, number]>): [number, number] {
  return [
    CAUSES.reduce((s, c) => s + b[c] * corners[c][0], 0),
    CAUSES.reduce((s, c) => s + b[c] * corners[c][1], 0),
  ];
}
