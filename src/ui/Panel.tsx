import type { ReactNode } from "react";
import { Badge } from "../controls";

export function Line({
  name,
  info,
  state,
  children,
  tag,
}: {
  name: ReactNode;
  info?: ReactNode;
  state?: string;
  children?: ReactNode;
  tag?: ReactNode;
}) {
  return (
    <div className="line">
      {tag}
      <div className="grow">
        <strong>{name}</strong>
        {info && <small>{info}</small>}
      </div>
      {state && <Badge state={state} />}
      {children && <div className="controls">{children}</div>}
    </div>
  );
}
export function Panel({
  title,
  extra,
  children,
}: {
  title: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <header>
        <h2>{title}</h2>
        {extra}
      </header>
      {children}
    </section>
  );
}
