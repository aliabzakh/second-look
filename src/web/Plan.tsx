import { changeOf, isUnsafe, needsLabel } from "../shared/detect.ts";
import type { Inspection } from "../shared/types.ts";

/** A made-up layout for the sample apartment. The record only gives room names. */
const W = 420;
const H = 320;
const ROOMS: Record<string, [x: number, y: number, w: number, h: number]> = {
  Balcony: [0, 0, 200, 46],
  "Living room": [0, 46, 200, 164],
  Bedroom: [200, 46, 220, 130],
  Kitchen: [0, 210, 150, 110],
  Entrance: [150, 210, 100, 110],
  Bathroom: [250, 176, 170, 80],
  "Laundry closet": [250, 256, 170, 64],
};
const WALLS =
  "M0 46h420v274H0zM200 46v130M0 210h200M200 176v34M200 176h220M150 210v110M250 176v144M250 256h170";
const GAPS = "M185 320h30M160 210h28M150 252v26M208 176h26M250 186v26M250 290v24M80 46h44";
const DOORS =
  "M185 320v-30a30 30 0 0 1 30 30M160 210v-28a28 28 0 0 1 28 28M150 278h-26a26 26 0 0 1 26-26M208 176v-26a26 26 0 0 1 26 26M250 186h-26a26 26 0 0 0 26 26M250 290h-24a24 24 0 0 0 24 24";

type Props = { inspection: Inspection; room: string | null; pick: (room: string) => void };

export function Plan({ inspection, room, pick }: Props) {
  const names = [...new Set(inspection.items.map((i) => i.room))];
  const others = names.filter((n) => !ROOMS[n]);

  const button = (name: string) => {
    const items = inspection.items.filter((i) => i.room === name);
    const open = items.filter((i) => needsLabel(changeOf(i)) && !inspection.decisions[i.id]).length;
    const seen = items.filter((i) => i.moveOut).length;
    const says =
      seen < items.length ? `${seen} of ${items.length} recorded` : open ? `${open} to label` : "nothing left to label";
    const box = ROOMS[name];
    const percent = (n: number, of: number) => `${(n / of) * 100}%`;
    return (
      <button
        key={name}
        className="room"
        aria-pressed={room === name}
        aria-label={`${name}, ${says}`}
        onClick={() => pick(name)}
        style={
          box && {
            left: percent(box[0], W),
            top: percent(box[1], H),
            width: percent(box[2], W),
            height: percent(box[3], H),
          }
        }
      >
        <span>{name}</span>
        <span className="strips">
          {items.map((i) => {
            const label = inspection.decisions[i.id]?.label;
            if (label) return <i key={i.id} className={`tape ${label}`} />;
            if (needsLabel(changeOf(i))) return <i key={i.id} className={isUnsafe(i) ? "open unsafe" : "open"} />;
            return null;
          })}
        </span>
      </button>
    );
  };

  return (
    <div className="plan">
      {others.length < names.length && (
        <div className="drawing">
          <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} aria-hidden="true">
            <path d="M0 46V0h200v46" className="rail" />
            <path d={WALLS} className="walls" />
            <path d={GAPS} className="gaps" />
            <path d={DOORS} className="doors" />
          </svg>
          <div className="rooms">{names.filter((n) => ROOMS[n]).map(button)}</div>
        </div>
      )}
      {others.length > 0 && <div className="other-rooms">{others.map(button)}</div>}
    </div>
  );
}
