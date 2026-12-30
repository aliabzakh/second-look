import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { readWorkbook } from "../src/server/sheet.ts";
import { changeOf } from "../src/shared/detect.ts";

const { inspection, moveOutSheet } = await readWorkbook(
  await readFile(new URL("../data/sample.xlsx", import.meta.url)),
);
const walked = inspection.items.map((i) => ({ ...i, moveOut: { ...moveOutSheet[i.id]!, photo: null } }));
const ids = (change: string) => walked.filter((i) => changeOf(i) === change).map((i) => Number(i.id));

test("the move-in record loads with its rooms, dates and gaps", () => {
  assert.equal(inspection.items.length, 26);
  assert.equal(inspection.unit, "Apartment 210, Maple Court");
  assert.deepEqual([inspection.movedIn, inspection.movedOut], ["2024-09-01", "2026-12-15"]);
  assert.equal(new Set(inspection.items.map((i) => i.room)).size, 7);
  assert.equal(inspection.items[21]!.moveIn.rating, null);
  assert.ok(inspection.items.every((i) => i.moveOut === null));
});

test("every change in the sample apartment is found", () => {
  assert.deepEqual(ids("worse"), [2, 3, 4, 5, 6, 7, 9, 11, 13, 14, 15, 17, 18, 19, 20, 23, 24, 25]);
  assert.deepEqual(ids("better"), [12]);
  assert.deepEqual(ids("cant-compare"), [22, 26]);
  assert.deepEqual(ids("note-only"), [16]);
  assert.deepEqual(ids("same"), [1, 8, 10, 21]);
});
