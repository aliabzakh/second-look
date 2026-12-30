import assert from "node:assert/strict";
import { test } from "node:test";
import { mark, score } from "../src/shared/score.ts";
import type { PersonLabels, TestCase } from "../src/shared/types.ts";

const line = (over: Partial<TestCase>): TestCase => ({
  id: "1", set: "sheet", of: "1", name: "", shown: "", first: "wear", second: "damage",
  clear: true, question: null, quotes: 0, thrownOut: 0, rule: "damage", ...over,
});
const labels: PersonLabels = {
  "1": { label: "wear", also: [], why: "" },
  "2": { label: "maintenance", also: ["wear"], why: "" },
  "3": { label: "cant-compare", also: [], why: "" },
};

test("asking is never counted as being right", () => {
  assert.equal(mark(line({ clear: false }), labels), "asked");
});

test("a label the person would also accept counts, one they never gave doesn't", () => {
  assert.equal(mark(line({ of: "2" }), labels), "right");
  assert.equal(mark(line({ first: "damage" }), labels), "wrong");
  assert.equal(mark(line({ of: "3" }), labels), "no reference");
  assert.equal(mark(line({ of: "99" }), labels), "no reference");
});

test("cases without a reference label are left out of the totals", () => {
  const s = score([line({}), line({ clear: false }), line({ of: "3" }), line({ first: "damage" })], labels);
  assert.deepEqual(s, { total: 3, right: 1, wrong: 1, asked: 1, askedWell: 1, rule: 0 });
});
