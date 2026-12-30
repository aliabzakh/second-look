import type { Change, Item } from "./types.ts";

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);

/**
 * True when the move-out note says something the move-in note did not.
 * "Older, light scratches" then "Light scratches" is not news. A blank then "New chip" is.
 */
export function noteSaysMore(before: string, after: string): boolean {
  const known = new Set(words(before));
  return words(after).some((w) => !known.has(w));
}

/** Compares the two records. Ratings first, then notes. Never guesses a missing rating. */
export function changeOf(item: Item): Change {
  if (!item.moveOut) return "waiting";
  const before = item.moveIn.rating;
  const after = item.moveOut.rating;
  if (before === null || after === null) return "cant-compare";
  if (after < before) return "worse";
  if (after > before) return "better";
  return noteSaysMore(item.moveIn.note, item.moveOut.note) ? "note-only" : "same";
}

export const needsLabel = (c: Change) => c === "worse" || c === "note-only";

/** Rated 1 means unsafe. That is urgent whatever the label turns out to be. */
export const isUnsafe = (item: Item) => item.moveOut?.rating === 1;

/** Plain-language reason an item can't be compared. */
export function whyNot(item: Item): string {
  if (item.moveIn.rating === null) {
    return `No move-in rating${item.moveIn.note ? ` (“${item.moveIn.note}”)` : ""}.`;
  }
  return `No move-out rating${item.moveOut?.note ? ` (“${item.moveOut.note}”)` : ""}.`;
}
