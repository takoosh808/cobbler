import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { RewardBadge } from "./badge";

export interface CompletedJobListProps {
  readonly children: ReactNode;
}

export interface CompletedJobItemProps<Path extends string = string> {
  readonly title: string;
  readonly titleAs?: "h2" | "h3";
  readonly href?: Route<Path> | undefined;
  readonly reward?: string | undefined;
  readonly meta?: string | undefined;
}

export function CompletedJobList({ children }: CompletedJobListProps) {
  return <ul className="stack-list">{children}</ul>;
}

export function CompletedJobItem<Path extends string>({
  title,
  titleAs: Title = "h3",
  href,
  reward,
  meta,
}: CompletedJobItemProps<Path>) {
  return (
    <li
      className={
        href === undefined ? "card completed-job" : "card problem-card"
      }
    >
      <Title>
        {href === undefined ? (
          title
        ) : (
          <Link className="problem-card__link" href={href}>
            {title}
          </Link>
        )}
      </Title>
      {reward === undefined ? null : (
        <p className="badges">
          <RewardBadge reward={reward} />
        </p>
      )}
      {meta === undefined ? null : <p className="meta">{meta}</p>}
    </li>
  );
}
