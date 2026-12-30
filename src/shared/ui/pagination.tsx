import type { Route } from "next";
import Link from "next/link";

export interface PaginationProps<Path extends string = string> {
  readonly previousHref?: Route<Path> | undefined;
  readonly nextHref?: Route<Path> | undefined;
}

export function Pagination<Path extends string>({
  previousHref,
  nextHref,
}: PaginationProps<Path>) {
  return previousHref === undefined && nextHref === undefined ? null : (
    <nav className="pagination" aria-label="Pagination">
      {previousHref === undefined ? null : (
        <Link className="text-link" href={previousHref} rel="prev">
          Previous page
        </Link>
      )}
      {nextHref === undefined ? null : (
        <Link className="text-link pagination__next" href={nextHref} rel="next">
          Next page
        </Link>
      )}
    </nav>
  );
}
