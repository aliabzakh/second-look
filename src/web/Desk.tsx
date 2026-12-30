import { motion } from "motion/react";
import { useState } from "react";
import { isClear, ranked } from "../shared/belief.ts";
import { changeOf, isUnsafe, needsLabel, whyNot } from "../shared/detect.ts";
import { CAUSES, CAUSE_NAME, type Assessment, type Cause, type Inspection, type Item, type State } from "../shared/types.ts";
import { go, post, sendPhoto, useAction } from "./api.ts";
import { Ask } from "./Ask.tsx";
import { day, Link, Problem, rated, Tape } from "./bits.tsx";
import { Plan } from "./Plan.tsx";
import { Triangle } from "./Triangle.tsx";

type Props = { state: State; inspection: Inspection; url: URL };

export function Desk({ state, inspection, url }: Props) {
  const room = url.searchParams.get("room");
  const { items, decisions, assessments } = inspection;
  const shown = items.filter((i) => i.moveOut && (!room || i.room === room));
  const open = shown.filter((i) => needsLabel(changeOf(i)) && !decisions[i.id]);
  open.sort((a, b) => Number(isUnsafe(b)) - Number(isUnsafe(a)));
  const groups: [string, Item[]][] = [
    ["To label", open],
    ["Can’t be compared", shown.filter((i) => changeOf(i) === "cant-compare")],
    ["Labelled", shown.filter((i) => decisions[i.id])],
    ["No worse than before", shown.filter((i) => ["same", "better"].includes(changeOf(i)))],
  ];
  const order = groups.flatMap(([, list]) => list);
  const item = order.find((i) => i.id === url.searchParams.get("item")) ?? order[0];
  const to = (i?: Item) => `/?${new URLSearchParams({ ...(room && { room }), ...(i && { item: i.id }) })}`;
  const left = items.filter((i) => !i.moveOut).length;

  return (
    <div className="desk">
      <aside>
        <header>
          <Link to="/start" aria-label="Second Look, load another record">
            <Tape kind="ink">Second Look</Tape>
          </Link>
          <h1>{inspection.unit}</h1>
          <p>
            Moved in {day(inspection.movedIn)}, out {day(inspection.movedOut)}
          </p>
        </header>
        <Plan inspection={inspection} room={room} pick={(r) => go(r === room ? "/" : `/?room=${encodeURIComponent(r)}`)} />
        <div className="actions">
          <Link to={room ? `/walk?room=${encodeURIComponent(room)}` : "/walk"} className="button">
            Record on phone
          </Link>
          <Link to="/report" className="button">
            Report
          </Link>
        </div>
        <nav aria-label="Items">
          {groups.map(([name, list]) =>
            list.length ? (
              <section key={name}>
                <h2>
                  {name} <span>{list.length}</span>
                </h2>
                {list.map((i) => (
                  <Link key={i.id} to={to(i)} className="row" aria-current={i === item || undefined}>
                    <span>
                      {i.name}
                      {!room && <small>{i.room}</small>}
                    </span>
                    <Mark item={i} busy={state.busy.includes(i.id)} a={assessments[i.id]} label={decisions[i.id]?.label} />
                  </Link>
                ))}
              </section>
            ) : null,
          )}
          {left > 0 && <p className="quiet">{left === 1 ? "1 item" : `${left} items`} not recorded at move-out yet.</p>}
          <Link to="/test" className="how-right">
            How often are suggestions right?
          </Link>
        </nav>
      </aside>
      <main>
        {item ? (
          <Detail key={item.id} state={state} inspection={inspection} item={item} next={() => go(to(open.find((i) => i.id !== item.id)))} />
        ) : (
          <Nothing room={room} canFill={state.onSheet.length > 0} />
        )}
      </main>
    </div>
  );
}

function Mark({ item, busy, a, label }: { item: Item; busy: boolean; a?: Assessment; label?: Cause }) {
  if (label) return <Tape kind={label} />;
  if (busy) return <small className="looking">Looking</small>;
  if (isUnsafe(item)) return <b className="unsafe-word">Unsafe</b>;
  if (a?.question && !a.answered) return <small>One question</small>;
  return null;
}

function Nothing({ room, canFill }: { room: string | null; canFill: boolean }) {
  const { busy, error, run } = useAction();
  return (
    <div className="nothing">
      <h2>{room ? `Nothing recorded in the ${room.toLowerCase()} yet` : "Nothing recorded at move-out yet"}</h2>
      <p>Walk through with your phone and rate each item. Changes show up here as you save them.</p>
      <div className="actions">
        <Link className="button main" to={room ? `/walk?room=${encodeURIComponent(room)}` : "/walk"}>
          Record on a phone
        </Link>
        {canFill && (
          <button disabled={busy} onClick={() => run(() => post("/api/fill", { room }))}>
            Copy the move-out tab from the file
          </button>
        )}
      </div>
      <Problem>{error}</Problem>
    </div>
  );
}

type DetailProps = { state: State; inspection: Inspection; item: Item; next: () => void };

function Detail({ state, inspection, item, next }: DetailProps) {
  const change = changeOf(item);
  const a = inspection.assessments[item.id];
  const decision = inspection.decisions[item.id];
  return (
    <article className="detail">
      <header>
        <div>
          <h2>{item.name}</h2>
          <p>
            {item.room}
            {item.age && `. ${/^\d/.test(item.age) ? `${item.age} old at move-in` : item.age}`}
          </p>
        </div>
        {decision && (
          <motion.div
            key={decision.label}
            className="stuck"
            initial={{ scale: 1.25, rotate: 3, opacity: 0 }}
            animate={{ scale: 1, rotate: -2, opacity: 1 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            <Tape kind={decision.label} />
          </motion.div>
        )}
      </header>
      {isUnsafe(item) && <p className="urgent">Rated unsafe. Fix this now, whatever the label turns out to be.</p>}
      <div className="records">
        <Record item={item} when="move-in" title={`Moved in, ${day(inspection.movedIn)}`} />
        <Record item={item} when="move-out" title={`Moved out, ${day(inspection.movedOut)}`} />
      </div>
      {a?.photos?.fitsNote === "no" && (
        <p className="mismatch">
          <b>The photo and the note don’t match.</b> {a.photos.check}
        </p>
      )}
      {change === "cant-compare" && (
        <section className="cant">
          <h3>This item can’t be compared</h3>
          <p>{whyNot(item)} It goes on the follow-up list in the report, with no label.</p>
        </section>
      )}
      {change === "better" && <p className="quiet">Rated higher than at move-in. No label needed.</p>}
      {change === "same" && <p className="quiet">Same rating, and the note adds nothing new. No label needed.</p>}
      {needsLabel(change) && (
        <>
          {change === "note-only" && (
            <p className="quiet">The rating is the same, but the move-out note describes something new.</p>
          )}
          <Verdict state={state} item={item} a={a} />
          <Label key={`label-${item.id}`} item={item} inspection={inspection} next={next} />
        </>
      )}
    </article>
  );
}

function Record({ item, when, title }: { item: Item; when: "move-in" | "move-out"; title: string }) {
  const visit = when === "move-in" ? item.moveIn : item.moveOut;
  const { busy, error, run } = useAction();
  return (
    <section className="record">
      <h3>{title}</h3>
      <strong>{rated(visit)}</strong>
      <p className={visit?.note ? "" : "quiet"}>{visit?.note || "No note"}</p>
      {visit?.photo && <img src={`/photos/${visit.photo}`} alt={`${item.name} at ${when}`} />}
      <label className="add-photo">
        {busy ? "Adding photo" : visit?.photo ? "Replace photo" : "Add a photo"}
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void run(() => sendPhoto(item.id, when, file));
            e.target.value = "";
          }}
        />
      </label>
      <Problem>{error}</Problem>
    </section>
  );
}

function Verdict({ state, item, a }: { state: State; item: Item; a?: Assessment }) {
  const { busy, error, run } = useAction();
  if (!a) {
    const problem = state.problems[item.id];
    if (state.busy.includes(item.id)) {
      return (
        <p className="looking big" role="status">
          Weighing wear, damage and maintenance against the record
        </p>
      );
    }
    return (
      <div className="off">
        <p>{!state.ai ? "Suggestions are off until an API key is added. You can still label this yourself." : problem || "Not looked at yet."}</p>
        {state.ai && (
          <button disabled={busy} onClick={() => run(() => post("/api/look"))}>
            {problem ? "Try again" : "Look at the changes"}
          </button>
        )}
        <Problem>{error}</Problem>
      </div>
    );
  }
  const [first, second] = ranked(a.belief) as [Cause, Cause];
  const name = (c: Cause) => CAUSE_NAME[c].toLowerCase();
  return (
    <section className="verdict">
      <Triangle a={a} />
      <div className="says">
        <h3 aria-live="polite">
          {isClear(a.belief) ? `This looks like ${name(first)}` : `Could be ${name(first)} or ${name(second)}`}
        </h3>
        {isClear(a.belief) && !a.answered && <p>{a.reason}</p>}
        {!isClear(a.belief) && !a.question && <p>No quick check would settle it. Use your judgement.</p>}
        {!isClear(a.belief) && a.answered && <p>That answer didn’t settle it. Use your judgement.</p>}
        <Ask id={item.id} a={a} />
      </div>
      <div className="cases">
        {ranked(a.belief).map((c) => {
          const { for: pro, against } = a.cases.find((x) => x.cause === c)!;
          return (
            <div key={c}>
              <Tape kind={c} />
              <dl>
                <dt>For</dt>
                <dd>{pro ? <Fact {...pro} /> : "Nothing in the record."}</dd>
                <dt>Against</dt>
                <dd>{against ? <Fact {...against} /> : "Nothing in the record."}</dd>
              </dl>
            </div>
          );
        })}
      </div>
      {a.rejected.length > 0 && (
        <details>
          <summary>
            {a.rejected.length === 1 ? "1 quote was thrown out" : `${a.rejected.length} quotes were thrown out`} because the
            words aren’t in the record
          </summary>
          <ul>
            {a.rejected.map((r, i) => (
              <li key={i}>
                For {name(r.cause)}, the AI quoted “{r.quote}” from the {r.source}.
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

const Fact = ({ point, quote, source }: { point: string; quote: string; source: string }) => (
  <>
    {point}{" "}
    <q>
      {quote}
    </q>{" "}
    <small>{source}</small>
  </>
);

function Label({ item, inspection, next }: { item: Item; inspection: Inspection; next: () => void }) {
  const { busy, error, run } = useAction();
  const a = inspection.assessments[item.id];
  const decision = inspection.decisions[item.id];
  const [comment, setComment] = useState(decision?.comment ?? "");
  const suggested = a && isClear(a.belief) ? ranked(a.belief)[0] : null;
  const save = (label: Cause | null) => run(() => post(`/api/items/${item.id}/label`, { label, comment }));
  return (
    <section className={`label${decision ? " chosen" : ""}`}>
      <h3>Your label</h3>
      <div className="choices">
        {CAUSES.map((c) => (
          <div key={c} className="choice">
            <button
              className={`tape ${c}`}
              aria-pressed={decision?.label === c}
              disabled={busy}
              onClick={() => save(decision?.label === c ? null : c)}
            >
              {CAUSE_NAME[c]}
            </button>
            <small>{suggested === c ? "Suggested" : ""}</small>
          </div>
        ))}
      </div>
      {decision && (
        <>
          <label htmlFor="comment">Comment for the report, if it needs one</label>
          <textarea
            id="comment"
            maxLength={600}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            onBlur={() => comment !== decision.comment && save(decision.label)}
          />
          <button className="main" onClick={next}>
            Next item
          </button>
        </>
      )}
      <Problem>{error}</Problem>
    </section>
  );
}
