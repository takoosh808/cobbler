import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { RewardBadge, StatusBadge, type StatusBadgeProps } from "./badge";

export interface ProblemListProps {
  readonly children: ReactNode;
}

export interface ProblemCardProps<Path extends string = string> {
  readonly href: Route<Path>;
  readonly title: string;
  readonly titleAs?: "h2" | "h3";
  readonly reward: string;
  readonly status: StatusBadgeProps;
  readonly summary?: string | undefined;
  readonly meta?: string | undefined;
  readonly progress?: ReactNode;
}

export function ProblemList({ children }: ProblemListProps) {
  return <ul className="stack-list">{children}</ul>;
}

export function ProblemCard<Path extends string>({
  href,
  title,
  titleAs: Title = "h2",
  reward,
  status,
  summary,
  meta,
  progress,
}: ProblemCardProps<Path>) {
  return (
    <li className="card problem-card">
      <Title>
        <Link className="problem-card__link" href={href}>
          {title}
        </Link>
      </Title>
      <p className="badges">
        <RewardBadge reward={reward} />
        <StatusBadge {...status} />
      </p>
      {summary === undefined ? null : (
        <p className="problem-card__summary">{summary}</p>
      )}
      {meta === undefined ? null : <p className="meta">{meta}</p>}
      {progress}
    </li>
  );
}
