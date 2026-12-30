import { useEffect, useState } from "react";
import { mark, score } from "../shared/score.ts";
import { CAUSE_NAME, type PersonLabels, type TestCase, type TestRun } from "../shared/types.ts";
import { Link, Tape } from "./bits.tsx";

const SETS = {
  sheet: ["The sample’s own notes", "19 items that changed in the supplied spreadsheet."],
  reworded: ["The same facts in other words", "12 of those notes, rewritten to avoid the obvious words. We made these up."],
  photo: ["A photo and nothing else", "12 openly licensed photos, with no rating or note to lean on."],
} as const;

/** How often the tool agrees with a person who labelled the cases without seeing its answers. */
export function Test() {
  const [data, setData] = useState<{ run: TestRun | null; labels: PersonLabels } | null>(null);
  const [problem, setProblem] = useState(false);
  useEffect(() => {
    fetch("/api/evaluation")
      .then((r) => r.json())
      .then(setData)
      .catch(() => setProblem(true));
  }, []);
  if (problem) return <p className="waiting">Couldn’t load the test results.</p>;
  if (!data) return <p className="waiting">Loading the test results</p>;
  const { run, labels } = data;
  return (
    <main className="test">
      <Link to="/">Back to review</Link>
      <h1>How often is it right?</h1>
      {!run ? (
        <p>The test hasn’t been run yet. Run npm run evaluate, with an API key in .env.</p>
      ) : (
        <Results run={run} labels={labels} />
      )}
    </main>
  );
}

function Results({ run, labels }: { run: TestRun; labels: PersonLabels }) {
  const quotes = run.cases.reduce((n, c) => n + c.quotes, 0);
  const thrownOut = run.cases.reduce((n, c) => n + c.thrownOut, 0);
  const labelled = Object.keys(labels).length > 0;
  const wrong = run.cases.filter((c) => mark(c, labels) === "wrong");
  const all = score(run.cases, labels);
  return (
    <>
      {all.total > 0 && (
        <p className="total">
          Across {all.total} cases it was right {all.right} times, asked for a check {all.asked} times and was wrong{" "}
          {all.wrong} times.
        </p>
      )}
      <p>
        One person labelled every case before seeing what the tool said. These are the tool’s first answers, before anyone
        answered its questions. Run on {new Date(run.ranAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}{" "}
        with {run.model}.
      </p>
      {!labelled && <p className="mismatch">There are no reference labels yet, so nothing can be scored.</p>}
      {labelled &&
        (Object.keys(SETS) as (keyof typeof SETS)[]).map((set) => {
          const s = score(run.cases.filter((c) => c.set === set), labels);
          if (!s.total) return null;
          const bar = (n: number, kind: string, words: string) =>
            n > 0 && (
              <div className={kind} style={{ flex: n }}>
                <b>{n}</b> {words}
              </div>
            );
          return (
            <section key={set}>
              <h2>{SETS[set][0]}</h2>
              <p>{SETS[set][1]}</p>
              <div className="bar">
                {bar(s.right, "right", "right")}
                {bar(s.asked, "asked", "asked first")}
                {bar(s.wrong, "wrong", "wrong")}
              </div>
              <p>
                {s.asked > 0 &&
                  `When it asked, the person’s label was one of the two it was torn between ${s.askedWell} times out of ${s.asked}. `}
                {set !== "photo" && `A keyword rule gets ${s.rule} of ${s.total}, and never asks.`}
              </p>
            </section>
          );
        })}
      {wrong.length > 0 && (
        <section>
          <h2>What it got wrong</h2>
          {wrong.map((c) => (
            <Wrong key={c.id} c={c} labels={labels} />
          ))}
        </section>
      )}
      <section>
        <h2>Traps</h2>
        {run.traps.map((t) => (
          <div key={t.name} className="trap">
            <b>{t.passed ? "Held" : "Failed"}</b>
            <p>
              {t.name}. {t.expect}. <span className="quiet">{t.got}</span>
            </p>
          </div>
        ))}
      </section>
      <section>
        <h2>Quotes</h2>
        <p>
          The AI has to quote the record for every reason it gives, and code checks each quote word for word. It gave{" "}
          {quotes} quotes in this test and {thrownOut} {thrownOut === 1 ? "was" : "were"} thrown out.
        </p>
      </section>
      <section>
        <h2>What this doesn’t show</h2>
        <p>
          This is a small test with one person’s labels, and people disagree about wear and damage. The keyword rule was
          written after reading the sample’s notes, and the rewordings were written to avoid its words.
          {run.failed.length > 0 && ` ${run.failed.length} cases could not be run.`}
        </p>
      </section>
    </>
  );
}

function Wrong({ c, labels }: { c: TestCase; labels: PersonLabels }) {
  const l = labels[c.of]!;
  return (
    <div className="miss">
      {c.set === "photo" && <img src={`/evals/photos/${c.shown}.jpg`} alt={c.name} />}
      <div>
        <h3>{c.name}</h3>
        {c.set !== "photo" && <p>{c.shown}</p>}
        <p>
          Tool: <Tape kind={c.first} /> Person: <Tape kind={l.label as keyof typeof CAUSE_NAME} />
        </p>
        {l.why && <p>{l.why}</p>}
      </div>
    </div>
  );
}
