import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "./button";

export interface FilterBarProps {
  readonly action: Route;
  readonly label: string;
  readonly submitLabel?: string;
  readonly clearHref?: Route | undefined;
  readonly children: ReactNode;
}

export function FilterBar({
  action,
  label,
  submitLabel = "Apply filters",
  clearHref,
  children,
}: FilterBarProps) {
  return (
    <form
      className="card filter-bar"
      action={action}
      method="get"
      role="search"
      aria-label={label}
    >
      <div className="filter-bar__fields">{children}</div>
      <div className="actions">
        <Button type="submit" variant="secondary">
          {submitLabel}
        </Button>
        {clearHref === undefined ? null : (
          <Link className="text-link" href={clearHref}>
            Clear filters
          </Link>
        )}
      </div>
    </form>
  );
}
