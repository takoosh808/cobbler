import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  EmptyState,
  JobProgress,
  Pagination,
  ProblemCard,
  ProblemList,
} from "../../shared/ui";
import { getMember, SiteShell } from "../01-accounts";
import {
  formatDate,
  formatReward,
  PageNotice,
  ticketLabel,
} from "../03-problems";
import { SentJobsNotice } from "../11-direct-jobs";
import type { ListJobsError } from "./jobs";
import { listOwnJobs } from "./server";
import { jobBadges } from "./status-badge";

function listFailure(error: ListJobsError): string {
  switch (error.code) {
    case "unauthenticated":
      return redirect("/sign-in");
    case "invalid-input":
      return "That page link is not valid.";
    case "unavailable":
      return "We could not load your jobs. Wait a moment, then reload the page.";
  }
}

export async function JobsScreen({
  searchParams,
}: {
  readonly searchParams: Promise<
    Readonly<Record<string, string | readonly string[] | undefined>>
  >;
}) {
  const title = "Jobs";
  const member = await getMember();
  if (!member) {
    return (
      <PageNotice title={title} message="Jobs are not available now." />
    );
  }
  const { after } = await searchParams;
  const result = await listOwnJobs(member.role, { after });
  if (!result.ok) {
    return (
      <PageNotice
        title={title}
        message={listFailure(result.error)}
        currentPath="/jobs"
        link={{ href: "/jobs", label: "Show my newest jobs" }}
      />
    );
  }
  const { items, next } = result.value;
  const business = member.role === "business";
  return (
    <SiteShell currentPath="/jobs">
      <h1>{title}</h1>
      {business ? null : <SentJobsNotice />}
      {after ? (
        <p>
          <Link className="text-link" href="/jobs">
            Show newest
          </Link>
        </p>
      ) : null}
      {items.length === 0 ? (
        <EmptyState
          title={after ? "Nothing on this page" : "No jobs yet"}
          action={
            after ? undefined : (
              <Link
                className="text-link"
                href={business ? "/my-problems" : "/problems"}
              >
                {business ? "Go to my problems" : "Browse open problems"}
              </Link>
            )
          }
        >
          {after
            ? "There are no older items. Show the newest items."
            : business
              ? "A job starts when you pick an applicant, or when a developer accepts a job that you sent."
              : "A job starts when a vendor picks your application, or when you accept a job that a vendor sent you."}
        </EmptyState>
      ) : (
        <ProblemList>
          {items.map((job) => (
            <ProblemCard
              key={job.id.value}
              href={`/jobs/${job.id.value}`}
              title={job.title}
              reward={formatReward(job.rewardUsd)}
              status={jobBadges[job.status.state]}
              meta={`${ticketLabel(job.ticketNumber)} · ${business ? job.developerName : job.businessName} · ${job.direct ? "Accepted" : "Picked"} ${formatDate(job.pickedAt)}`}
              progress={
                job.status.state === "cancelled" ? undefined : (
                  <JobProgress
                    state={job.status.state}
                    direct={job.direct}
                    unpaid={job.rewardUsd === null}
                    paymentConfirmed={
                      job.status.state === "completed" &&
                      job.status.paymentConfirmedBy === "both"
                    }
                  />
                )
              }
            />
          ))}
        </ProblemList>
      )}
      <Pagination
        nextHref={next === null ? undefined : `/jobs?after=${next}`}
      />
    </SiteShell>
  );
}
