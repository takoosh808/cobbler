import { useId, type ReactNode } from "react";

export type FocusTarget = "result" | "around";

export interface CardProps {
  readonly title?: string;
  readonly titleAs?: "h1" | "h2" | "h3";
  readonly focusTarget?: FocusTarget;
  readonly children: ReactNode;
}

export function Card({
  title,
  titleAs: Title = "h2",
  focusTarget,
  children,
}: CardProps) {
  const id = useId();
  const named = focusTarget !== undefined;
  const titleId = `${id}title`;
  const bodyId = `${id}body`;
  const heading =
    title === undefined ? null : (
      <Title id={named ? titleId : undefined}>{title}</Title>
    );
  return named ? (
    <div
      className="card"
      role="group"
      aria-labelledby={title === undefined ? undefined : titleId}
      aria-describedby={bodyId}
      tabIndex={-1}
      data-focus-target={focusTarget}
    >
      {heading}
      <div className="card__body" id={bodyId}>
        {children}
      </div>
    </div>
  ) : (
    <div className="card">
      {heading}
      {children}
    </div>
  );
}
