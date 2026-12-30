import { useRef } from "react";
import { CAUSES, CAUSE_MEANS, CAUSE_NAME, type State } from "../shared/types.ts";
import { go, post, sendFile, useAction } from "./api.ts";
import { Problem, Tape } from "./bits.tsx";

export function Start({ state }: { state: State }) {
  const { busy, error, run } = useAction();
  const picker = useRef<HTMLInputElement>(null);
  const load = async (job: () => Promise<unknown>) => (await run(job)) && go("/");
  return (
    <main className="start">
      <div className="start-words">
        <Tape kind="ink">Second Look</Tape>
        <h1>See what changed since they moved in, and why.</h1>
        <p>
          Load the move-in record, walk the apartment with your phone, then put a label on each change. When a mark could
          go either way, you get one thing to check while you’re still in the room.
        </p>
        <div className="actions">
          <button className="main" disabled={busy} onClick={() => load(() => post("/api/load/sample"))}>
            {busy ? "Loading" : "Load the sample apartment"}
          </button>
          <button disabled={busy} onClick={() => picker.current?.click()}>
            Choose an Excel file
          </button>
          <input
            ref={picker}
            type="file"
            accept=".xlsx"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void load(() => sendFile("/api/load/file", file));
              e.target.value = "";
            }}
          />
        </div>
        {state.inspection && <p className="quiet">The inspection you have open now is kept on this computer.</p>}
        <Problem>{error}</Problem>
      </div>
      <ul className="rolls">
        {CAUSES.map((c) => (
          <li key={c} className={`tape ${c}`}>
            <b>{CAUSE_NAME[c]}</b>
            <span>{CAUSE_MEANS[c]}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
