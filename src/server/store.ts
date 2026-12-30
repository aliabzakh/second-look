import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Inspection, Item, State } from "../shared/types.ts";
import { aiReady } from "./ai.ts";
import type { Loaded, SheetVisit } from "./sheet.ts";

const DIR = process.env.DATA_DIR ?? ".data";
const FILE = join(DIR, "inspection.json");
const PHOTOS = join(DIR, "photos");

let inspection: Inspection | null = null;
let moveOutSheet: Record<string, SheetVisit> = {};
export const busy = new Set<string>();
export const problems: Record<string, string> = {};

const listeners = new Set<(s: State) => void>();

export async function open() {
  await mkdir(PHOTOS, { recursive: true });
  try {
    ({ inspection, moveOutSheet } = JSON.parse(await readFile(FILE, "utf8")) as Loaded);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
}

export const state = (): State => ({
  inspection,
  onSheet: Object.keys(moveOutSheet),
  busy: [...busy],
  problems,
  ai: aiReady(),
});

export function listen(f: (s: State) => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

export function tell() {
  const s = state();
  for (const f of listeners) f(s);
}

let writing = Promise.resolve();

/** Tells every open screen, then saves. Writes to a spare file first, so a crash can't leave half a record. */
export function save(): Promise<void> {
  tell();
  const body = JSON.stringify({ inspection, moveOutSheet }, null, 1);
  writing = writing
    .catch(() => {})
    .then(async () => {
      await writeFile(`${FILE}.new`, body);
      await rename(`${FILE}.new`, FILE);
    });
  return writing;
}

/** Starts a new inspection. The one before it is kept beside it, not deleted. */
export async function start(loaded: Loaded) {
  if (inspection) {
    await writing.catch(() => {});
    await rename(FILE, join(DIR, `before-${Date.now()}.json`)).catch(() => {});
  }
  ({ inspection, moveOutSheet } = loaded);
  for (const id of Object.keys(problems)) delete problems[id];
  await save();
}

export function current(): Inspection {
  if (!inspection) throw new Error("Load a move-in record first.");
  return inspection;
}

export function itemOf(id: string): Item {
  const item = current().items.find((i) => i.id === id);
  if (!item) throw new Error("That item isn’t in this record.");
  return item;
}

export const onSheet = (id: string) => moveOutSheet[id];

export async function keepPhoto(data: Buffer): Promise<string> {
  const isJpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (!isJpeg) throw new Error("That file isn’t a JPEG photo.");
  const name = `${createHash("sha256").update(data).digest("hex").slice(0, 16)}.jpg`;
  await writeFile(join(PHOTOS, name), data);
  return name;
}

export async function photo(name: string): Promise<Buffer | null> {
  if (!/^[0-9a-f]{16}\.jpg$/.test(name)) return null;
  return readFile(join(PHOTOS, name)).catch(() => null);
}
