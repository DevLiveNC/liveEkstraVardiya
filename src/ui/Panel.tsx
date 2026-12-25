import { useId, type ReactNode } from "react";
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
  description,
  extra,
  children,
}: {
  title: string;
  description?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section className="panel" aria-labelledby={titleId}>
      <header>
        <div className="panel-heading">
          <h2 id={titleId}>{title}</h2>
          {description && <p className="panel-description">{description}</p>}
        </div>
        {extra && <div className="panel-heading-actions">{extra}</div>}
      </header>
      {children}
    </section>
  );
}
