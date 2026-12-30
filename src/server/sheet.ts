import readXlsxFile from "read-excel-file/node";
import type { Inspection, Item, Visit } from "../shared/types.ts";

type Row = unknown[];
export type SheetVisit = Omit<Visit, "photo"> & { photo?: string };
export type Loaded = {
  inspection: Inspection;
  /** The Move-out tab, kept apart. Items only get it when somebody records them. */
  moveOutSheet: Record<string, SheetVisit>;
};

const text = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

function rating(v: unknown): number | null {
  const n = Number(text(v));
  return text(v) !== "" && Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

/** Finds columns by their heading, so a moved column doesn't break anything. */
function table(rows: Row[], tab: string) {
  const head = (rows[0] ?? []).map((h) => text(h).toLowerCase());
  const at = (start: string, required = true) => {
    const i = head.findIndex((h) => h.startsWith(start));
    if (i < 0 && required) throw new Error(`The ${tab} tab has no “${start}” column.`);
    return i;
  };
  const cols = {
    id: at("item"),
    room: at("room"),
    name: at("what to check"),
    age: at("age", false),
    rating: at("rating"),
    note: at("note"),
  };
  return rows.slice(1).flatMap((r) => {
    const id = text(r[cols.id]);
    if (!id) return [];
    return [
      {
        id,
        room: text(r[cols.room]),
        name: text(r[cols.name]),
        age: cols.age < 0 ? "" : text(r[cols.age]),
        visit: { rating: rating(r[cols.rating]), note: text(r[cols.note]) },
      },
    ];
  });
}

export async function readWorkbook(file: Buffer): Promise<Loaded> {
  const tabs = await readXlsxFile(file);
  const tab = (name: string) => {
    const found = tabs.find((t) => t.sheet.toLowerCase() === name.toLowerCase());
    if (!found) throw new Error(`This file has no “${name}” tab.`);
    return found.data as Row[];
  };

  const intro = (tabs[0]?.data as Row[]).map((r) => text(r[0])).join(" ");
  const dates = intro.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
  const unit = intro.match(/apartment (\w+) at ([A-Z]\w+(?: [A-Z]\w+)*)/);

  const items: Item[] = table(tab("Move-in"), "Move-in").map((r) => ({
    id: r.id,
    room: r.room,
    name: r.name,
    age: r.age,
    moveIn: { ...r.visit, photo: null },
    moveOut: null,
  }));

  return {
    inspection: {
      unit: unit ? `Apartment ${unit[1]}, ${unit[2]}` : "Apartment",
      movedIn: dates[0] ?? "",
      movedOut: dates[1] ?? "",
      items,
      assessments: {},
      decisions: {},
    },
    moveOutSheet: Object.fromEntries(
      table(tab("Move-out"), "Move-out").map((r) => [r.id, r.visit]),
    ),
  };
}
