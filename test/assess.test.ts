// These tests use a stand-in for the AI. They check the code around it, not how good its labels are.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ask } from "../src/server/ai.ts";
import { assess, factsOf, keyOf, quoteHolds, readPhotos } from "../src/server/assess.ts";
import type { Item } from "../src/shared/types.ts";

const dates = { movedIn: "2024-09-01", movedOut: "2026-12-15" };
const cabinet: Item = {
  id: "9",
  room: "Kitchen",
  name: "Cabinets",
  age: "12 years",
  moveIn: { rating: 4, note: "", photo: null },
  moveOut: { rating: 2, note: "One door torn off its hinge and missing", photo: null },
};

const quote = (q: string) => ({ source: "move-out note" as const, quote: q, point: "It was pulled off." });
const standIn = (support: Record<string, number>, forQuote = "torn off its hinge"): Ask =>
  (async ({ content }: { content: unknown }) => {
    const text = String(content);
    if (!text.includes("Explanation to judge")) {
      const split = (d: number) => ({ wear: 1 - d, damage: d, maintenance: 1 - d });
      return {
        questions: [
          { text: "Is the wood split?", why: "", options: [{ text: "Yes", likelihood: split(0.9) }, { text: "No", likelihood: split(0.1) }] },
        ],
      };
    }
    const cause = text.includes("judge: Damage") ? "damage" : text.includes("judge: Normal") ? "wear" : "maintenance";
    return { support: support[cause], for: quote(forQuote), against: null };
  }) as unknown as Ask;

test("a close call gets a question, a clear one doesn't", async () => {
  const close = await assess(standIn({ wear: 45, damage: 55, maintenance: 40 }), cabinet, dates, null);
  assert.equal(close.question?.text, "Is the wood split?");
  const clear = await assess(standIn({ wear: 5, damage: 95, maintenance: 5 }), cabinet, dates, null);
  assert.equal(clear.question, null);
});

test("a made-up quote is caught, dropped and costs the label half its score", async () => {
  const a = await assess(standIn({ wear: 5, damage: 95, maintenance: 5 }, "kicked in by the tenant"), cabinet, dates, null);
  assert.equal(a.rejected.length, 3);
  assert.ok(a.cases.every((c) => c.for === null));
  assert.equal(a.cases.find((c) => c.cause === "damage")!.support, 47.5);
  assert.match(a.reason, /no reason that could be checked/);
});

test("quotes are matched to the right source, whatever their case or punctuation", () => {
  const facts = factsOf(cabinet, dates, null);
  assert.ok(quoteHolds(facts, "move-out note", "One door TORN off."));
  assert.ok(quoteHolds(facts, "age", "12 years"));
  assert.ok(!quoteHolds(facts, "move-in note", "torn off"));
  assert.ok(!quoteHolds(facts, "move-out note", " "));
});

test("the photos are described before the note is shown", async () => {
  const seen: string[] = [];
  const ask = (async ({ system, content }: { system: string; content: unknown }) => {
    seen.push(system + JSON.stringify(content));
    return seen.length === 1 ? { before: "A white door.", after: "No door." } : { fitsNote: "yes", check: "" };
  }) as unknown as Ask;
  await readPhotos(ask, cabinet, null, { type: "image/jpeg", data: "" });
  assert.ok(!seen[0]!.includes("torn off"));
  assert.ok(seen[1]!.includes("torn off"));
});

test("editing the record makes the old assessment out of date", () => {
  assert.notEqual(keyOf(cabinet), keyOf({ ...cabinet, moveOut: { ...cabinet.moveOut!, rating: 3 } }));
});
