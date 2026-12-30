import { changeOf, isUnsafe, needsLabel, whyNot } from "../shared/detect.ts";
import { CAUSE_NAME, type Inspection, type Item } from "../shared/types.ts";
import { day, Link, rated, Tape } from "./bits.tsx";

/** The finished report. Every label in it was chosen by a person. */
export function Report({ inspection }: { inspection: Inspection }) {
  const { items, decisions } = inspection;
  const changed = items.filter((i) => needsLabel(changeOf(i)));
  const undecided = changed.filter((i) => !decisions[i.id]);
  const unrecorded = items.filter((i) => !i.moveOut);
  const blocked = items.filter((i) => changeOf(i) === "cant-compare");
  const fine = items.filter((i) => ["same", "better"].includes(changeOf(i)));
  const urgent = items.filter(isUnsafe);
  const toFix = changed.filter((i) => decisions[i.id]?.label === "maintenance" && !isUnsafe(i));
  const rooms = [...new Set(items.map((i) => i.room))];
  const unfinished = undecided.length + unrecorded.length;

  return (
    <main className="report">
      <div className="report-bar">
        <Link to="/" className="button">
          Back to review
        </Link>
        <button className="main" onClick={() => print()}>
          Print or save as PDF
        </button>
      </div>
      {unfinished > 0 && (
        <aside className="draft">
          <h2>This is a draft</h2>
          {undecided.length > 0 && (
            <p>
              Still to label:{" "}
              {undecided.map((i, n) => (
                <span key={i.id}>
                  {n > 0 && ", "}
                  <Link to={`/?item=${i.id}`}>
                    {i.name.toLowerCase()} ({i.room.toLowerCase()})
                  </Link>
                </span>
              ))}
              .
            </p>
          )}
          {unrecorded.length > 0 && <p>Not recorded at move-out: {unrecorded.map(where).join(", ")}.</p>}
        </aside>
      )}
      <div className="sheet">
        <header>
          <h1>Move-out report</h1>
          <p>
            {inspection.unit}. Moved in {day(inspection.movedIn)}, moved out {day(inspection.movedOut)}.
          </p>
        </header>

        {(urgent.length > 0 || toFix.length > 0) && (
          <section className="to-do">
            <h2>To fix</h2>
            <ul>
              {urgent.map((i) => (
                <li key={i.id}>
                  <b>Now, rated unsafe:</b> {where(i)}. {i.moveOut!.note}
                </li>
              ))}
              {toFix.map((i) => (
                <li key={i.id}>
                  {where(i)}. {i.moveOut!.note}
                </li>
              ))}
            </ul>
          </section>
        )}

        {rooms.map((room) => {
          const here = changed.filter((i) => i.room === room && decisions[i.id]);
          return here.length ? (
            <section key={room}>
              <h2>{room}</h2>
              {here.map((i) => (
                <Changed key={i.id} item={i} inspection={inspection} />
              ))}
            </section>
          ) : null;
        })}

        {blocked.length > 0 && (
          <section>
            <h2>Can’t be compared</h2>
            <p>These have no label, because one of the two ratings is missing.</p>
            {blocked.map((i) => (
              <div key={i.id} className="blocked">
                <h3>{where(i)}</h3>
                <p>
                  {whyNot(i)}{" "}
                  {i.moveOut!.rating === null
                    ? "To do: rate it as soon as it can be checked."
                    : `At move-out: ${rated(i.moveOut)}. ${i.moveOut!.note}. To do: look for an older photo or record.`}
                </p>
              </div>
            ))}
          </section>
        )}

        {fine.length > 0 && (
          <section>
            <h2>No worse than at move-in</h2>
            <p>{fine.map(where).join(", ")}.</p>
          </section>
        )}
        <footer>
          A person chose every label in this report. The labels describe condition only. They don’t say who pays for
          anything.
        </footer>
      </div>
    </main>
  );
}

const where = (i: Item) => `${i.name} (${i.room.toLowerCase()})`;

function Changed({ item, inspection }: { item: Item; inspection: Inspection }) {
  const { label, comment } = inspection.decisions[item.id]!;
  const a = inspection.assessments[item.id];
  const visits = [
    ["Move-in", item.moveIn, inspection.movedIn],
    ["Move-out", item.moveOut!, inspection.movedOut],
  ] as const;
  return (
    <article className="changed">
      <header>
        <h3>{item.name}</h3>
        <Tape kind={label}>{CAUSE_NAME[label]}</Tape>
      </header>
      <div className="visits">
        {visits.map(([when, visit, date]) => (
          <div key={when}>
            {visit.photo && <img src={`/photos/${visit.photo}`} alt={`${item.name}, ${day(date)}`} />}
            <p>
              <b>{when}:</b> {rated(visit)}
              {visit.note && `. ${visit.note}`}
            </p>
          </div>
        ))}
      </div>
      {a?.answered && (
        <p>
          <b>Checked on site:</b> {a.question!.text} {a.answered}.
        </p>
      )}
      {comment && (
        <p>
          <b>Comment:</b> {comment}
        </p>
      )}
    </article>
  );
}
