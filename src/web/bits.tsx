import type { AnchorHTMLAttributes, ReactNode } from "react";
import { CAUSE_NAME, RATING_NAME, type Cause, type Visit } from "../shared/types.ts";
import { go } from "./api.ts";

export function Tape({ kind, children }: { kind: Cause | "ink"; children?: ReactNode }) {
  return <span className={`tape ${kind}`}>{children ?? CAUSE_NAME[kind as Cause]}</span>;
}

export function Link({ to, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      href={to}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        go(to);
      }}
      {...rest}
    />
  );
}

export const day = (iso: string) =>
  iso
    ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "date not recorded";

export const rated = (v: Visit | null) =>
  v?.rating ? `${v.rating}, ${RATING_NAME[v.rating]!.toLowerCase()}` : "Not rated";

export function Problem({ children }: { children: ReactNode }) {
  return children ? (
    <p className="problem" role="alert">
      {children}
    </p>
  ) : null;
}
