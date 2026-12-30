import { useEffect, useState, type FormEvent } from "react";
import { changeOf, needsLabel } from "../shared/detect.ts";
import { RATING_NAME, type Inspection, type Item, type State } from "../shared/types.ts";
import { go, post, sendPhoto, useAction } from "./api.ts";
import { Ask } from "./Ask.tsx";
import { Link, Problem, rated } from "./bits.tsx";
import { Camera } from "./Camera.tsx";
import { Plan } from "./Plan.tsx";

type Props = { state: State; inspection: Inspection; url: URL };
const inRoom = (room: string) => `/walk?room=${encodeURIComponent(room)}`;

/** The phone side: pick a room, rate what's in it, answer what's asked before leaving. */
export function Walk({ state, inspection, url }: Props) {
  const item = inspection.items.find((i) => i.id === url.searchParams.get("item"));
  const room = item?.room ?? url.searchParams.get("room");
  useEffect(() => {
    scrollTo(0, 0); // In braces: newer Chrome returns a promise here, which React would try to call.
  }, [item?.id, room]);

  if (item) return <Entry key={item.id} item={item} inspection={inspection} />;
  if (room && inspection.items.some((i) => i.room === room)) {
    return <Room room={room} state={state} inspection={inspection} />;
  }
  const done = inspection.items.filter((i) => i.moveOut).length;
  return (
    <main className="walk">
      <header>
        <Link to="/">Desk view</Link>
        <h1>Which room are you in?</h1>
        <p>
          {done} of {inspection.items.length} items recorded
        </p>
      </header>
      <Plan inspection={inspection} room={null} pick={(r) => go(inRoom(r))} />
    </main>
  );
}

function Room({ room, state, inspection }: { room: string; state: State; inspection: Inspection }) {
  const items = inspection.items.filter((i) => i.room === room);
  const ask = items.filter((i) => inspection.assessments[i.id]?.question && !inspection.decisions[i.id]);
  const waiting = ask.filter((i) => !inspection.assessments[i.id]!.answered).length;
  const looking = items.filter((i) => state.busy.includes(i.id)).length;
  const { busy, error, run } = useAction();
  const canFill = items.some((i) => !i.moveOut && state.onSheet.includes(i.id));
  return (
    <main className="walk">
      <header>
        <Link to="/walk">All rooms</Link>
        <h1>{room}</h1>
        <p role="status">
          {looking
            ? `Checking ${looking === 1 ? "1 change" : `${looking} changes`}. Stay a moment, there may be a question.`
            : waiting
              ? `${waiting === 1 ? "1 thing" : `${waiting} things`} to check before you leave`
              : `${items.filter((i) => i.moveOut).length} of ${items.length} items recorded`}
        </p>
      </header>
      {ask.map((i) => (
        <section key={i.id} className="while-here">
          <h2>{i.name}</h2>
          <Ask id={i.id} a={inspection.assessments[i.id]!} />
        </section>
      ))}
      <div className="things">
        {items.map((i) => (
          <Link key={i.id} to={`/walk?item=${i.id}`} className="thing">
            <span>{i.name}</span>
            <small>{i.moveOut ? summary(i) : `At move-in: ${rated(i.moveIn)}`}</small>
          </Link>
        ))}
      </div>
      {canFill && (
        <button disabled={busy} onClick={() => run(() => post("/api/fill", { room }))}>
          Copy the rest of this room from the file
        </button>
      )}
      <Problem>{error}</Problem>
      <AddItem room={room} />
    </main>
  );
}

function summary(i: Item) {
  const change = changeOf(i);
  if (change === "cant-compare") return "Recorded. Can’t be compared";
  if (needsLabel(change)) return change === "worse" ? `Went from ${i.moveIn.rating} to ${i.moveOut!.rating}` : "Something new in the note";
  return "Recorded. No worse than before";
}

function AddItem({ room }: { room: string }) {
  const { busy, error, run } = useAction();
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get("name"));
    await run(async () => go(`/walk?item=${(await post("/api/items", { room, name })).id}`));
  };
  return (
    <details className="add-item">
      <summary>Add something that isn’t listed</summary>
      <form onSubmit={add}>
        <label htmlFor="new-item">What is it?</label>
        <input id="new-item" name="name" required maxLength={80} autoComplete="off" />
        <button disabled={busy}>Add to {room.toLowerCase()}</button>
        <Problem>{error}</Problem>
      </form>
    </details>
  );
}

function Entry({ item, inspection }: { item: Item; inspection: Inspection }) {
  const [rating, setRating] = useState<number | null | undefined>(item.moveOut ? item.moveOut.rating : undefined);
  const [note, setNote] = useState(item.moveOut?.note ?? "");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [camera, setCamera] = useState(false);
  const { busy, error, run } = useAction();
  const before = item.moveIn;

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const next = inspection.items.find((i) => i.room === item.room && !i.moveOut && i.id !== item.id);
  const save = () =>
    run(async () => {
      if (photo) await sendPhoto(item.id, "move-out", photo);
      await post(`/api/items/${item.id}/move-out`, { rating: rating ?? null, note });
      go(next ? `/walk?item=${next.id}` : inRoom(item.room), true);
    });
  const picture = preview ?? (item.moveOut?.photo && `/photos/${item.moveOut.photo}`);

  if (camera) {
    return (
      <Camera
        guide={before.photo && `/photos/${before.photo}`}
        done={(taken) => {
          if (taken) setPhoto(taken);
          setCamera(false);
        }}
      />
    );
  }
  return (
    <main className="walk entry">
      <header>
        <Link to={inRoom(item.room)}>{item.room}</Link>
        <h1>{item.name}</h1>
      </header>
      <section className="then">
        {before.photo && <img src={`/photos/${before.photo}`} alt={`${item.name} at move-in`} />}
        <p>
          At move-in: <b>{rated(before)}</b>
          {before.note && `. ${before.note}`}
        </p>
      </section>
      <fieldset>
        <legend>How is it now?</legend>
        <div className="ratings">
          {[5, 4, 3, 2, 1].map((n) => (
            <label key={n}>
              <input type="radio" name="rating" checked={rating === n} onChange={() => setRating(n)} />
              <b>{n}</b>
              <span>{RATING_NAME[n]}</span>
              {before.rating === n && <i>Move-in</i>}
            </label>
          ))}
        </div>
        <label className="cant-rate">
          <input type="checkbox" checked={rating === null} onChange={(e) => setRating(e.target.checked ? null : undefined)} />
          I can’t rate this today
        </label>
      </fieldset>
      <label htmlFor="note">{rating === null ? "Why not?" : "What do you see?"}</label>
      <textarea id="note" value={note} maxLength={600} onChange={(e) => setNote(e.target.value)} />
      {picture && <img className="taken" src={picture} alt={`${item.name} now`} />}
      <div className="actions">
        <button onClick={() => setCamera(true)}>{picture ? "Retake photo" : "Take a photo"}</button>
        <label className="button">
          Choose a photo
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              setPhoto(e.target.files?.[0] ?? photo);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <Problem>{error}</Problem>
      <footer>
        <button className="main" disabled={busy || rating === undefined} onClick={save}>
          {busy ? "Saving" : rating === undefined ? "Rate it to save" : next ? `Save, then ${next.name.toLowerCase()}` : "Save"}
        </button>
      </footer>
    </main>
  );
}
