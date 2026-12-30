import { motion } from "motion/react";
import { afterAnswer, isClear, place, ranked } from "../shared/belief.ts";
import { CAUSES, CAUSE_NAME, type Assessment, type Belief, type Cause } from "../shared/types.ts";

const CORNERS: Record<Cause, [number, number]> = {
  damage: [200, 44],
  wear: [36, 316],
  maintenance: [364, 316],
};
const TAGS: Record<Cause, [x: number, y: number, w: number]> = {
  damage: [160, 8, 80],
  wear: [0, 326, 108],
  maintenance: [286, 326, 114],
};
const at = (b: Belief) => place(b, CORNERS);

/** The part of the triangle where one cause is far enough ahead to suggest it. */
function zone(c: Cause): string {
  const [a, b] = CAUSES.filter((x) => x !== c) as [Cause, Cause];
  const mix = (top: number, first: number, second: number) =>
    at({ [c]: top, [a]: first, [b]: second } as Belief)
      .map((n) => n.toFixed(1))
      .join(" ");
  return `M${mix(1, 0, 0)}L${mix(0.675, 0.325, 0)}L${mix(0.5667, 0.2167, 0.2167)}L${mix(0.675, 0, 0.325)}Z`;
}

const torn = (x: number, y: number, w: number) =>
  `M${x} ${y}h${w}l-4 4 4 4-4 4 4 4-4 4 4 4h${-w}l4-4-4-4 4-4-4-4 4-4z`;

/**
 * Where the evidence sits between the three causes. It moves when a question is answered,
 * and only then shows where the other answers would have led, so nobody can pick an answer by its result.
 */
export function Triangle({ a }: { a: Assessment }) {
  const [x, y] = at(a.belief);
  const [px, py] = at(a.prior);
  const top = CAUSE_NAME[ranked(a.belief)[0]!].toLowerCase();
  const others = a.answered ? a.question!.options.filter((o) => o.text !== a.answered) : [];
  const spring = { type: "spring", duration: 0.9, bounce: 0.18 } as const;
  return (
    <svg
      className="triangle"
      viewBox="0 0 400 356"
      role="img"
      aria-label={isClear(a.belief) ? `The evidence points to ${top}.` : `Too close to call. It leans towards ${top}.`}
    >
      <path d={`M${CORNERS.damage}L${CORNERS.wear}L${CORNERS.maintenance}Z`} className="ground" />
      {CAUSES.map((c) => (
        <path key={c} d={zone(c)} className={`zone ${c}`} />
      ))}
      <text x="200" y="306" className="middle">
        Too close to call
      </text>
      {CAUSES.map((c) => {
        const [tx, ty, w] = TAGS[c];
        return (
          <g key={c} className={`tag ${c}`}>
            <path d={torn(tx, ty, w)} />
            <text x={tx + w / 2} y={ty + 17}>
              {CAUSE_NAME[c]}
            </text>
          </g>
        );
      })}
      {others.map((o) => {
        const [gx, gy] = at(afterAnswer(a.prior, o));
        return (
          <g key={o.text} className="ghost">
            <path d={`M${px} ${py}L${gx} ${gy}`} />
            <circle cx={gx} cy={gy} r="7" />
          </g>
        );
      })}
      {a.answered && (
        <>
          <motion.path
            className="moved"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={spring}
            d={`M${px} ${py}L${x} ${y}`}
          />
          <circle className="was" cx={px} cy={py} r="5" />
        </>
      )}
      <motion.circle className="now" r="11" initial={false} animate={{ cx: x, cy: y }} transition={spring} />
    </svg>
  );
}
