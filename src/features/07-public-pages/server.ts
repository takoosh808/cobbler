import "server-only";
import { cache } from "react";
import type { Id, Page, Result } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import {
  createSessionClient,
  requestClient,
  requestUserId,
} from "../../shared/supabase/server";
import { getViewer } from "../01-accounts";
import {
  getOwnPageWith,
  pageOwnerWith,
  savePageWith,
  setPageVisibilityWith,
  visiblePageOfWith,
  type OwnPage,
  type OwnPageError,
  type SavePageError,
} from "./owning";
import {
  listPublicJobsWith,
  readPublicJobWith,
  readPublicPageWith,
  type PublicJob,
  type PublicJobSummary,
  type PublicPage,
  type ReadPublicError,
} from "./reading";

async function configured(): Promise<boolean> {
  return (await getViewer()).state !== "unconfigured";
}

export const readPublicPage = cache(
  async (pageId: string): Promise<Result<PublicPage, ReadPublicError>> =>
    (await configured())
      ? withDeadline(readPublicPageWith(await requestClient(), pageId))
      : { ok: false, error: { code: "unavailable" } },
);

export const readPublicJob = cache(
  async (jobId: string): Promise<Result<PublicJob, ReadPublicError>> =>
    (await configured())
      ? withDeadline(readPublicJobWith(await requestClient(), jobId))
      : { ok: false, error: { code: "unavailable" } },
);

export async function listPublicJobs(
  pageId: string,
  after: unknown,
): Promise<Result<Page<PublicJobSummary>, ReadPublicError>> {
  return withDeadline(
    listPublicJobsWith(await requestClient(), pageId, after),
  );
}

export async function getOwnPage(): Promise<
  Result<OwnPage | null, OwnPageError>
> {
  return withDeadline(getOwnPageWith(await requestClient(), requestUserId));
}

export async function savePage(
  input: unknown,
): Promise<Result<null, SavePageError>> {
  return withDeadline(savePageWith(await createSessionClient(), input));
}

export async function setPageVisibility(isPublic: boolean) {
  return withDeadline(
    setPageVisibilityWith(await createSessionClient(), isPublic),
  );
}

export async function pageOwner(pageId: string): Promise<Id<"account"> | null> {
  return pageOwnerWith(await requestClient(), pageId);
}

export async function visiblePageOf(
  accountId: string,
): Promise<Id<"public-page"> | null> {
  return visiblePageOfWith(await requestClient(), accountId);
}
