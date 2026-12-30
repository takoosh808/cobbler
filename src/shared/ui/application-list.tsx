import type { ReactNode } from "react";
import { StatusBadge, type StatusBadgeProps } from "./badge";

export interface ApplicationListProps {
  readonly children: ReactNode;
}

export interface ApplicationItemProps {
  readonly heading: ReactNode;
  readonly headingAs?: "h2" | "h3";
  readonly status?: StatusBadgeProps | undefined;
  readonly meta?: string | undefined;
  readonly children: ReactNode;
}

export function ApplicationList({ children }: ApplicationListProps) {
  return <ul className="stack-list">{children}</ul>;
}

export function ApplicationItem({
  heading,
  headingAs: Heading = "h3",
  status,
  meta,
  children,
}: ApplicationItemProps) {
  return (
    <li className="card application">
      <Heading className="application__heading">{heading}</Heading>
      {status === undefined ? null : (
        <p className="badges">
          <StatusBadge {...status} />
        </p>
      )}
      <div className="application__message">{children}</div>
      {meta === undefined ? null : <p className="meta">{meta}</p>}
    </li>
  );
}
