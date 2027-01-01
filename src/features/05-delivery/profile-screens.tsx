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
import { getMember } from "../01-accounts";
import { formatDate, formatReward } from "../03-problems";
import { ReportSection } from "../06-moderation";
import { PublicPageLink } from "../07-public-pages";
import { ProfessorSection } from "../09-professors";
import type { ListCompletedJobsError } from "./jobs";
import { listCancelledJobs, listCompletedJobs } from "./server";

type SearchParams = Promise<
  Readonly<Record<string, string | readonly string[] | undefined>>
>;

const privateNote =
  " · Sent directly: only the vendor and the developer see this";

function listFailure(error: ListCompletedJobsError): string {
  switch (error.code) {
    case "unauthenticated":
      return redirect("/sign-in");
    case "not-found":
      return notFound();
    case "invalid-input":
      return "That page link is not valid.";
    case "unavailable":
      return "We could not load these jobs. Wait a moment, then reload the page.";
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
            Show newest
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
            ? "There are no older items. Show the newest items."
            : "This list shows completed jobs."}
        </EmptyState>
      ) : (
        <>
          <CompletedJobList>
            {result.value.items.map((job) => (
              <CompletedJobItem
                key={job.key}
                title={job.title}
                href={
                  job.problemId
                    ? `/problems/${job.problemId.value}`
                    : undefined
                }
                reward={formatReward(job.rewardUsd)}
                meta={`${job.businessName} · Completed ${formatDate(job.completedAt)}${job.payment === "unconfirmed" ? " · Delivered, payment unconfirmed" : ""}${job.private ? privateNote : ""}`}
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
        Cancelled after submitted work: no resubmission after a change request
      </h2>
      {after ? (
        <p>
          <Link className="text-link" href={path}>
            Show newest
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
            ? "There are no older items. Show the newest items."
            : "This list shows jobs cancelled after submitted work, with no resubmission after a change request."}
        </EmptyState>
      ) : (
        <>
          <CompletedJobList>
            {result.value.items.map((job) => (
              <CompletedJobItem
                key={job.id.value}
                title={job.title}
                meta={`Cancelled ${formatDate(job.cancelledAt)} · Submitted work, with no resubmission after a change request${job.private ? privateNote : ""}`}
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

async function ReportPerson({ accountId }: { readonly accountId: string }) {
  const member = await getMember();
  return member && member.id.value !== accountId ? (
    <ReportSection key={accountId} kind="account" targetId={accountId} />
  ) : null;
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
    <OwnProfileScreen
      history={(profile) => (
        <>
          <p>
            <Link className="button button--primary" href="/profile/public-page">
              Set up my public page
            </Link>
          </p>
          {profile.role === "business" ? <ProfessorSection /> : null}
          {historyFor(searchParams, () => "/profile")(profile)}
        </>
      )}
    />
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
      history={(profile) => (
        <>
          <PublicPageLink accountId={profile.accountId.value} />
          <ReportPerson accountId={profile.accountId.value} />
          {historyFor(searchParams, (id) => `/profiles/${id}`)(profile)}
        </>
      )}
    />
  );
}
