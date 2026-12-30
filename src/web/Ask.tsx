import type { Assessment } from "../shared/types.ts";
import { post, useAction } from "./api.ts";
import { Problem } from "./bits.tsx";

/** The one question worth asking. Same card on the phone and at the desk. */
export function Ask({ id, a }: { id: string; a: Assessment }) {
  const { busy, error, run } = useAction();
  if (!a.question) return null;
  const answer = (text: string | null) => run(() => post(`/api/items/${id}/answer`, { answer: text }));

  if (a.answered) {
    return (
      <div className="ask answered">
        <p>
          {a.question.text} <b>{a.answered}</b>
        </p>
        <button className="plain" disabled={busy} onClick={() => answer(null)}>
          Change answer
        </button>
        <Problem>{error}</Problem>
      </div>
    );
  }
  return (
    <div className="ask">
      <h3>{a.question.text}</h3>
      <p>{a.question.why}</p>
      <div className="answers">
        {a.question.options.map((o) => (
          <button key={o.text} disabled={busy} onClick={() => answer(o.text)}>
            {o.text}
          </button>
        ))}
      </div>
      <Problem>{error}</Problem>
    </div>
  );
}
