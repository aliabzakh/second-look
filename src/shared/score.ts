import type { Cause, PersonLabels, TestCase } from "./types.ts";

export type Mark = "right" | "wrong" | "asked" | "no reference";

const accepts = (labels: PersonLabels, c: TestCase, cause: Cause) => {
  const l = labels[c.of];
  return Boolean(l && (l.label === cause || l.also.includes(cause)));
};

/** A suggestion counts as right only if the person's label, or one they'd also accept, matches it. */
export function mark(c: TestCase, labels: PersonLabels): Mark {
  const l = labels[c.of]?.label;
  if (!l || l === "none" || l === "cant-compare") return "no reference";
  if (!c.clear) return "asked";
  return accepts(labels, c, c.first) ? "right" : "wrong";
}

export function score(cases: TestCase[], labels: PersonLabels) {
  const marks = cases.map((c) => mark(c, labels));
  const count = (m: Mark) => marks.filter((x) => x === m).length;
  const known = cases.filter((_, i) => marks[i] !== "no reference");
  return {
    total: known.length,
    right: count("right"),
    wrong: count("wrong"),
    asked: count("asked"),
    /** Of the ones it asked about, how often was the person's label one of the two it was torn between? */
    askedWell: known.filter((c) => !c.clear && (accepts(labels, c, c.first) || accepts(labels, c, c.second))).length,
    rule: known.filter((c) => c.rule && accepts(labels, c, c.rule)).length,
  };
}
