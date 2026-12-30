import type { ReactNode } from "react";

export interface CardProps {
  readonly title?: string;
  readonly titleAs?: "h1" | "h2";
  readonly children: ReactNode;
}

export function Card({ title, titleAs: Title = "h2", children }: CardProps) {
  return (
    <div className="card">
      {title === undefined ? null : <Title>{title}</Title>}
      {children}
    </div>
  );
}
