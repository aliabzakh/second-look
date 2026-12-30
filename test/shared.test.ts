import assert from "node:assert/strict";
import { test } from "node:test";
import {
  afterAnswer,
  answerOdds,
  bestQuestion,
  doubt,
  isClear,
  normalise,
  place,
  tidyOptions,
  worthAsking,
} from "../src/shared/belief.ts";
import { changeOf, noteSaysMore } from "../src/shared/detect.ts";
import type { Belief, Item, Question } from "../src/shared/types.ts";

const tie: Belief = { wear: 1 / 3, damage: 1 / 3, maintenance: 1 / 3 };
const sum = (b: Belief) => b.wear + b.damage + b.maintenance;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

const item = (a: number | null, an: string, b: number | null, bn: string): Item => ({
  id: "1",
  room: "Kitchen",
  name: "Tap",
  age: "",
  moveIn: { rating: a, note: an, photo: null },
  moveOut: { rating: b, note: bn, photo: null },
});

test("changes are read from ratings, then notes", () => {
  assert.equal(changeOf(item(5, "", 2, "Broken")), "worse");
  assert.equal(changeOf(item(2, "Loud", 5, "New one")), "better");
  assert.equal(changeOf(item(4, "", 4, "")), "same");
  assert.equal(changeOf(item(4, "", 4, "New chip on the edge")), "note-only");
  assert.equal(changeOf(item(3, "Older, light scratches", 3, "Light scratches")), "same");
  assert.equal(changeOf({ ...item(4, "", 4, ""), moveOut: null }), "waiting");
});

test("a missing rating is never guessed", () => {
  assert.equal(changeOf(item(null, "Not checked", 3, "Three dents")), "cant-compare");
  assert.equal(changeOf(item(4, "Small crack", null, "Covered in snow")), "cant-compare");
});

test("an emptied note is not a new finding", () => {
  assert.equal(noteSaysMore("Clean and working", ""), false);
});

test("beliefs always sum to 1, even from bad numbers", () => {
  near(sum(normalise({ wear: 80, damage: 20, maintenance: 0 })), 1);
  near(sum(normalise({ wear: NaN, damage: -4, maintenance: 0 })), 1);
});

test("an answer moves belief towards the cause that predicts it", () => {
  const after = afterAnswer(tie, {
    text: "The wood is split",
    likelihood: { wear: 0.1, damage: 0.8, maintenance: 0.1 },
  });
  near(sum(after), 1);
  assert.ok(after.damage > 0.75);
  assert.ok(isClear(after));
  assert.ok(doubt(after) < doubt(tie));
});

const sharp: Question = {
  text: "Is the wood split?",
  why: "",
  options: [
    { text: "Yes", likelihood: { wear: 0.1, damage: 0.9, maintenance: 0.1 } },
    { text: "No", likelihood: { wear: 0.9, damage: 0.1, maintenance: 0.9 } },
  ],
};
const useless: Question = {
  text: "What colour is it?",
  why: "",
  options: [
    { text: "White", likelihood: { wear: 0.5, damage: 0.5, maintenance: 0.5 } },
    { text: "Brown", likelihood: { wear: 0.5, damage: 0.5, maintenance: 0.5 } },
  ],
};

test("the question that splits the causes wins, and an empty one is never asked", () => {
  assert.equal(bestQuestion(tie, [useless, sharp])?.text, sharp.text);
  assert.equal(bestQuestion(tie, [useless]), null);
  assert.ok(worthAsking(tie, sharp) > worthAsking(tie, useless));
});

test("averaging over every answer gives back the starting belief", () => {
  const options = tidyOptions(sharp.options);
  const odds = answerOdds(tie, options);
  near(odds.reduce((a, b) => a + b, 0), 1);
  const back = options.reduce((s, o, i) => s + odds[i]! * afterAnswer(tie, o).damage, 0);
  assert.ok(Math.abs(back - tie.damage) < 0.01);
});

test("a certain belief sits on its corner", () => {
  const at = place(
    { wear: 0, damage: 1, maintenance: 0 },
    { wear: [0, 0], damage: [10, 0], maintenance: [5, 9] },
  );
  assert.deepEqual(at, [10, 0]);
});
