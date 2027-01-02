import { useId, type ReactNode } from "react";

export interface CardProps {
  readonly title?: string;
  readonly titleAs?: "h1" | "h2" | "h3";
  readonly focusTarget?: boolean;
  readonly children: ReactNode;
}

export function Card({
  title,
  titleAs: Title = "h2",
  focusTarget = false,
  children,
}: CardProps) {
  const id = useId();
  const titleId = `${id}title`;
  const bodyId = `${id}body`;
  const heading =
    title === undefined ? null : (
      <Title id={focusTarget ? titleId : undefined}>{title}</Title>
    );
  return focusTarget ? (
    <div
      className="card"
      role="group"
      aria-labelledby={title === undefined ? undefined : titleId}
      aria-describedby={bodyId}
      tabIndex={-1}
      data-focus-target=""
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
