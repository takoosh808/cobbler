import "server-only";
import Link from "next/link";
import { visiblePageOf } from "./server";

export async function PublicPageLink({
  accountId,
}: {
  readonly accountId: string;
}) {
  const pageId = await visiblePageOf(accountId);
  return pageId ? (
    <p>
      <Link className="text-link" href={`/neighbors/${pageId.value}`}>
        See public page
      </Link>
    </p>
  ) : null;
}

export async function PublicProblemNotice({
  accountId,
}: {
  readonly accountId: string;
}) {
  const pageId = await visiblePageOf(accountId);
  return pageId ? (
    <p className="notice">
      Your public page is on. Anyone can read your open problems, also without an
      account.
    </p>
  ) : null;
}
