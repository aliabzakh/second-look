import { changeOf, needsLabel } from "../shared/detect.ts";
import type { Item } from "../shared/types.ts";
import { aiReady, askClaude, explain } from "./ai.ts";
import { assess, keyOf, readPhotos, type Picture } from "./assess.ts";
import { busy, current, itemOf, photo, problems, save, tell } from "./store.ts";

const AT_ONCE = 5;
let running = 0;
const queue: (() => void)[] = [];

async function turn<T>(job: () => Promise<T>): Promise<T> {
  if (running >= AT_ONCE) await new Promise<void>((go) => queue.push(go));
  running++;
  try {
    return await job();
  } finally {
    running--;
    queue.shift()?.();
  }
}

async function picture(name: string | null): Promise<Picture | null> {
  const data = name ? await photo(name) : null;
  return data && { type: "image/jpeg", data: data.toString("base64") };
}

/** An edited record needs a fresh look, so what was said about the old one goes. */
export function forgetIfChanged(item: Item) {
  const { assessments, decisions } = current();
  const old = assessments[item.id];
  if (old && old.key !== keyOf(item)) {
    delete assessments[item.id];
    delete decisions[item.id];
  }
  if (!needsLabel(changeOf(item))) delete decisions[item.id];
}

/** Has the AI look at one item, if it changed and hasn't been looked at yet. */
export async function look(id: string): Promise<void> {
  const inspection = current();
  const item = structuredClone(itemOf(id));
  if (!aiReady() || busy.has(id) || !needsLabel(changeOf(item))) return;
  if (inspection.assessments[id]?.key === keyOf(item)) return;

  busy.add(id);
  delete problems[id];
  tell();
  try {
    const found = await turn(async () => {
      const after = await picture(item.moveOut!.photo);
      const photos = after && (await readPhotos(askClaude, item, await picture(item.moveIn.photo), after));
      return assess(askClaude, item, inspection, photos);
    });
    if (current() === inspection && keyOf(itemOf(id)) === found.key) inspection.assessments[id] = found;
  } catch (e) {
    problems[id] = explain(e);
  } finally {
    busy.delete(id);
  }
  await save();
  // The record was edited while the AI was looking: look again.
  if (current() === inspection && !problems[id]) await look(id);
}

export async function lookAtAll() {
  await Promise.all(current().items.map((i) => look(i.id)));
}
