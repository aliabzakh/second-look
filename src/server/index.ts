import { readFile } from "node:fs/promises";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { afterAnswer, ranked } from "../shared/belief.ts";
import { changeOf, needsLabel } from "../shared/detect.ts";
import { CAUSES } from "../shared/types.ts";
import { forgetIfChanged, look, lookAtAll } from "./look.ts";
import { readWorkbook } from "./sheet.ts";
import { current, itemOf, keepPhoto, listen, onSheet, open, photo, save, start, state } from "./store.ts";

await open();
const app = new Hono();
app.use(csrf());
app.onError((e, c) => c.json({ error: e instanceof z.ZodError ? "That entry isn’t complete." : e.message }, 400));

const later = (job: Promise<void>) => void job.catch((e) => console.error(e));

// The live state. The desk screen follows along while someone records on a phone.
app.get("/api/live", (c) =>
  streamSSE(c, async (stream) => {
    const send = (s: unknown) => void stream.writeSSE({ data: JSON.stringify(s) }).catch(() => {});
    const stop = listen(send);
    stream.onAbort(() => void stop());
    send(state());
    while (!stream.aborted) {
      await stream.sleep(20_000);
      await stream.writeSSE({ event: "still-here", data: "" });
    }
  }),
);

// 1. Load the move-in record.
app.post("/api/load/sample", async (c) => {
  const sample = await readWorkbook(await readFile("data/sample.xlsx"));
  // Three items come with a photo from each visit. See data/photos/CREDITS.md.
  for (const id of ["3", "5", "15"]) {
    const item = sample.inspection.items.find((i) => i.id === id)!;
    item.moveIn.photo = await keepPhoto(await readFile(`data/photos/${id}-move-in.jpg`));
    sample.moveOutSheet[id]!.photo = await keepPhoto(await readFile(`data/photos/${id}-move-out.jpg`));
  }
  await start(sample);
  return c.json({});
});
app.post("/api/load/file", async (c) => {
  const file = (await c.req.formData()).get("file");
  if (!(file instanceof File) || file.size > 5_000_000) throw new Error("Choose an .xlsx file under 5 MB.");
  await start(await readWorkbook(Buffer.from(await file.arrayBuffer())));
  return c.json({});
});

// 2. Record the move-out.
const Entry = z.object({ rating: z.number().int().min(1).max(5).nullable(), note: z.string().trim().max(600) });

app.post("/api/items/:id/move-out", async (c) => {
  const item = itemOf(c.req.param("id"));
  item.moveOut = { photo: item.moveOut?.photo ?? null, ...Entry.parse(await c.req.json()) };
  forgetIfChanged(item);
  await save();
  later(look(item.id));
  return c.json({});
});

app.post("/api/items/:id/photo/:when", async (c) => {
  const item = itemOf(c.req.param("id"));
  const name = await keepPhoto(Buffer.from(await c.req.arrayBuffer()));
  if (c.req.param("when") === "move-in") item.moveIn.photo = name;
  else item.moveOut = { rating: null, note: "", ...item.moveOut, photo: name };
  forgetIfChanged(item);
  await save();
  later(look(item.id));
  return c.json({ name });
});

app.post("/api/items", async (c) => {
  const New = z.object({ room: z.string().trim().min(1).max(60), name: z.string().trim().min(1).max(80) });
  const { room, name } = New.parse(await c.req.json());
  const { items } = current();
  const id = String(Math.max(0, ...items.map((i) => Number(i.id) || 0)) + 1);
  const end = items.findLastIndex((i) => i.room === room);
  const item = { id, room, name, age: "", moveIn: { rating: null, note: "", photo: null }, moveOut: null };
  items.splice(end < 0 ? items.length : end + 1, 0, item);
  await save();
  return c.json({ id });
});

app.post("/api/fill", async (c) => {
  const { room } = z.object({ room: z.string().nullable() }).parse(await c.req.json());
  for (const item of current().items) {
    const line = onSheet(item.id);
    if (line && !item.moveOut && (room === null || item.room === room)) item.moveOut = { photo: null, ...line };
  }
  await save();
  later(lookAtAll());
  return c.json({});
});

// 3. Settle each change.
app.post("/api/look", async (c) => {
  later(lookAtAll());
  return c.json({});
});

app.post("/api/items/:id/answer", async (c) => {
  const a = current().assessments[itemOf(c.req.param("id")).id];
  const { answer } = z.object({ answer: z.string().nullable() }).parse(await c.req.json());
  const option = a?.question?.options.find((o) => o.text === answer);
  if (!a || (answer !== null && !option)) throw new Error("That question has changed. Look again.");
  a.answered = answer;
  a.belief = option ? afterAnswer(a.prior, option) : a.prior;
  await save();
  return c.json({});
});

app.post("/api/items/:id/label", async (c) => {
  const item = itemOf(c.req.param("id"));
  const Label = z.object({ label: z.enum(CAUSES).nullable(), comment: z.string().trim().max(600) });
  const { label, comment } = Label.parse(await c.req.json());
  if (!needsLabel(changeOf(item))) throw new Error("This item doesn’t need a label.");
  const { decisions, assessments } = current();
  const a = assessments[item.id];
  if (label) decisions[item.id] = { label, comment, suggested: a ? ranked(a.belief)[0]! : null };
  else delete decisions[item.id];
  await save();
  return c.json({});
});

app.get("/photos/:name", async (c) => {
  const data = await photo(c.req.param("name"));
  if (!data) return c.notFound();
  return c.body(new Uint8Array(data), 200, { "content-type": "image/jpeg", "cache-control": "max-age=31536000, immutable" });
});

app.get("/api/evaluation", async (c) => {
  const read = async (name: string) => JSON.parse(await readFile(`evals/${name}.json`, "utf8").catch(() => "null"));
  return c.json({ run: await read("results"), labels: (await read("labels")) ?? {} });
});
app.use("/evals/photos/*", serveStatic({ root: "." }));

app.use("*", serveStatic({ root: "dist" }));
app.get("*", serveStatic({ path: "dist/index.html" }));

const port = Number(process.env.PORT ?? 8787);
// Only this computer can reach it, unless HOST is set to let a phone on the same network in.
const hostname = process.env.HOST ?? "127.0.0.1";
serve({ fetch: app.fetch, port, hostname }, () => console.log(`Second Look: http://localhost:${port}`));
