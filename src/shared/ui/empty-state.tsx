import type { ReactNode } from "react";

export interface EmptyStateProps {
  readonly title: string;
  readonly titleAs?: "h2" | "h3";
  readonly action?: ReactNode;
  readonly children?: ReactNode;
}

export function EmptyState({
  title,
  titleAs: Title = "h2",
  action,
  children,
}: EmptyStateProps) {
  return (
    <div className="empty-state">
      <Title>{title}</Title>
      {children === undefined ? null : <p>{children}</p>}
      {action}
    </div>
  );
}
