import "server-only";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  CompletedJobItem,
  CompletedJobList,
  EmptyState,
  Pagination,
} from "../../shared/ui";
import {
  OwnProfileScreen,
  ProfileScreen,
  type ProfileHistory,
} from "../02-profiles";
import { formatDate, formatReward } from "../03-problems";
import type { ListCompletedJobsError } from "./jobs";
import { listCancelledJobs, listCompletedJobs } from "./server";

type SearchParams = Promise<
  Readonly<Record<string, string | readonly string[] | undefined>>
>;

function listFailure(error: ListCompletedJobsError): string {
  switch (error.code) {
    case "unauthenticated":
      return redirect("/sign-in");
    case "not-found":
      return notFound();
    case "invalid-input":
      return "That page link is not valid.";
    case "unavailable":
      return "We could not load these jobs. Reload the page in a moment.";
  }
}

type ProfilePath = "/profile" | `/profiles/${string}`;

async function CompletedWork({
  developerId,
  searchParams,
  path,
}: {
  readonly developerId: string;
  readonly searchParams: SearchParams;
  readonly path: ProfilePath;
}) {
  const { after } = await searchParams;
  const result = await listCompletedJobs(developerId, { after });
  return (
    <>
      <h2>Completed jobs</h2>
      {after ? (
        <p>
          <Link className="text-link" href={path}>
            Back to newest
          </Link>
        </p>
      ) : null}
      {!result.ok ? (
        <p>{listFailure(result.error)}</p>
      ) : result.value.items.length === 0 ? (
        <EmptyState
          title={after ? "Nothing on this page" : "No completed jobs yet"}
          titleAs="h3"
        >
          {after
            ? "There is nothing further back. Go back to the newest."
            : "Jobs show here once they are completed."}
        </EmptyState>
      ) : (
        <>
          <CompletedJobList>
            {result.value.items.map((job) => (
              <CompletedJobItem
                key={job.problemId.value}
                title={job.title}
                href={`/problems/${job.problemId.value}`}
                reward={formatReward(job.rewardUsd)}
                meta={`${job.businessName} · Completed ${formatDate(job.completedAt)}${job.payment === "unconfirmed" ? " · Delivered, payment unconfirmed" : ""}`}
              />
            ))}
          </CompletedJobList>
          <Pagination
            nextHref={
              result.value.next === null
                ? undefined
                : `${path}?after=${result.value.next}`
            }
          />
        </>
      )}
    </>
  );
}

async function CancelledWork({
  businessId,
  searchParams,
  path,
}: {
  readonly businessId: string;
  readonly searchParams: SearchParams;
  readonly path: ProfilePath;
}) {
  const { after } = await searchParams;
  const result = await listCancelledJobs(businessId, { after });
  return (
    <>
      <h2>
        Cancelled after work was submitted: no resubmission after changes were
        requested
      </h2>
      {after ? (
        <p>
          <Link className="text-link" href={path}>
            Back to newest
          </Link>
        </p>
      ) : null}
      {!result.ok ? (
        <p>{listFailure(result.error)}</p>
      ) : result.value.items.length === 0 ? (
        <EmptyState
          title={after ? "Nothing on this page" : "No cancelled jobs"}
          titleAs="h3"
        >
          {after
            ? "There is nothing further back. Go back to the newest."
            : "Jobs cancelled after work was submitted, with no resubmission after changes were requested, show here."}
        </EmptyState>
      ) : (
        <>
          <CompletedJobList>
            {result.value.items.map((job) => (
              <CompletedJobItem
                key={job.id.value}
                title={job.title}
                meta={`Cancelled ${formatDate(job.cancelledAt)} · Work submitted, not resubmitted after requested changes`}
              />
            ))}
          </CompletedJobList>
          <Pagination
            nextHref={
              result.value.next === null
                ? undefined
                : `${path}?after=${result.value.next}`
            }
          />
        </>
      )}
    </>
  );
}

function historyFor(
  searchParams: SearchParams,
  path: (accountId: string) => ProfilePath,
): ProfileHistory {
  return function history(profile) {
    const { value } = profile.accountId;
    return profile.role === "developer" ? (
      <CompletedWork
        developerId={value}
        searchParams={searchParams}
        path={path(value)}
      />
    ) : (
      <CancelledWork
        businessId={value}
        searchParams={searchParams}
        path={path(value)}
      />
    );
  };
}

export function OwnWorkProfileScreen({
  searchParams,
}: {
  readonly searchParams: SearchParams;
}) {
  return (
    <OwnProfileScreen history={historyFor(searchParams, () => "/profile")} />
  );
}

export function PublicProfileScreen({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly accountId: string }>;
  readonly searchParams: SearchParams;
}) {
  return (
    <ProfileScreen
      params={params}
      history={historyFor(searchParams, (id) => `/profiles/${id}`)}
    />
  );
}
