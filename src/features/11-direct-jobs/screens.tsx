import "server-only";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  EmptyState,
  Pagination,
  ProblemCard,
  ProblemList,
} from "../../shared/ui";
import { getMember, SiteShell } from "../01-accounts";
import {
  categoryNames,
  formatDate,
  formatReward,
  headingNames,
  ticketLabel,
} from "../03-problems/format";
import { PageNotice } from "../03-problems/page-notice";
import { problemBadge } from "../03-problems/problem-badge";
import { SendProblemForm } from "../03-problems/screens";
import { listSentProblems } from "../03-problems/server";
import { pageOwner, readPublicPage } from "../07-public-pages/server";
import { sendJobAction } from "./actions";

export async function SendJobScreen({
  params,
}: {
  readonly params: Promise<{ readonly pageId: string }>;
}) {
  const title = "Send a job";
  const member = await getMember();
  if (!member) {
    return <PageNotice title={title} message="Jobs are not available now." />;
  }
  if (member.role !== "business") {
    return (
      <PageNotice
        title={title}
        message="Only vendor accounts can send jobs. Your account is a developer account."
      />
    );
  }
  const { pageId } = await params;
  const page = await readPublicPage(pageId);
  if (!page.ok) {
    return page.error.code === "not-found" ? (
      notFound()
    ) : (
      <PageNotice
        title={title}
        message="We could not load this page. Wait a moment, then reload it."
      />
    );
  }
  if (page.value.kind !== "developer" || !(await pageOwner(pageId))) {
    notFound();
  }
  return (
    <SiteShell>
      <p>
        Only {page.value.displayName} and you can see this job. If it completes,
        or if you cancel it after submitted work, your profiles show a record
        without its title.
      </p>
      <SendProblemForm
        heading={`Send a job to ${page.value.displayName}`}
        send={sendJobAction.bind(null, pageId)}
        backHref={`/neighbors/${pageId}`}
      />
    </SiteShell>
  );
}

export async function SentJobsScreen({
  searchParams,
}: {
  readonly searchParams: Promise<
    Readonly<Record<string, string | readonly string[] | undefined>>
  >;
}) {
  const title = "Jobs sent to you";
  const member = await getMember();
  if (!member) {
    return <PageNotice title={title} message="Jobs are not available now." />;
  }
  if (member.role !== "developer") {
    return (
      <PageNotice
        title={title}
        message="Only developer accounts receive jobs. Your account is a vendor account."
        link={{ href: "/my-problems", label: "Go to my problems" }}
      />
    );
  }
  const { after } = await searchParams;
  const result = await listSentProblems({ after });
  if (!result.ok) {
    if (result.error.code === "unauthenticated") {
      redirect("/sign-in");
    }
    return (
      <PageNotice
        title={title}
        message={
          result.error.code === "invalid-input"
            ? "That page link is not valid."
            : "We could not load the jobs. Wait a moment, then reload the page."
        }
        link={{ href: "/sent-jobs", label: "Show the newest jobs" }}
      />
    );
  }
  const { items, next } = result.value;
  return (
    <SiteShell currentPath="/jobs">
      <h1>{title}</h1>
      {after ? (
        <p>
          <Link className="text-link" href="/sent-jobs">
            Show newest
          </Link>
        </p>
      ) : null}
      {items.length === 0 ? (
        <EmptyState title={after ? "Nothing on this page" : "No jobs yet"}>
          {after
            ? "There are no older items. Show the newest items."
            : "A vendor can send you a job from your public page."}
        </EmptyState>
      ) : (
        <ProblemList>
          {items.map((problem) => (
            <ProblemCard
              key={problem.id.value}
              href={`/problems/${problem.id.value}`}
              title={problem.title}
              reward={formatReward(problem.rewardUsd)}
              status={problemBadge(problem)}
              summary={problem.summary}
              meta={[
                ticketLabel(problem.ticketNumber),
                ...headingNames(problem.heading),
                categoryNames[problem.category],
                problem.businessName,
                formatDate(problem.postedAt),
              ].join(" · ")}
            />
          ))}
        </ProblemList>
      )}
      <Pagination
        nextHref={next === null ? undefined : `/sent-jobs?after=${next}`}
      />
    </SiteShell>
  );
}
