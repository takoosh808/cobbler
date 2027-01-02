import "server-only";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ApplicationItem,
  ApplicationList,
  Card,
  EmptyState,
  Pagination,
  type StatusBadgeProps,
} from "../../shared/ui";
import { getMember, SiteShell } from "../01-accounts";
import {
  CloseProblemForm,
  EditProblemScreen,
  formatDate,
  formatReward,
  getProblem,
  PageNotice,
  ProblemDetails,
  ticketLabel,
  type Problem,
} from "../03-problems";
import {
  CancellationRecord,
  getJobForProblem,
  PickDeveloperForm,
} from "../05-delivery";
import { ReportSection } from "../06-moderation";
import { SentJobSection } from "../11-direct-jobs";
import type { ListApplicantsError, OwnApplication } from "./applications";
import { ApplyForm } from "./apply-form";
import { applicationLimits } from "./schemas";
import {
  getOwnApplication,
  listApplicants,
  listOwnApplications,
} from "./server";

type SearchParams = Promise<
  Readonly<Record<string, string | readonly string[] | undefined>>
>;

function listFailure(error: ListApplicantsError): string {
  switch (error.code) {
    case "unauthenticated":
      return redirect("/sign-in");
    case "not-found":
      return notFound();
    case "invalid-input":
      return "That page link is not valid.";
    case "unavailable":
      return "We could not load applications. Wait a moment, then reload the page.";
  }
}

function isTaken(problem: Problem): boolean {
  return problem.state.status === "closed" && problem.state.taken;
}

function outcome({ job, problem }: OwnApplication): StatusBadgeProps {
  if (job) {
    if (job.cancelled) {
      return { tone: "closed", label: "Job cancelled" };
    }
    return {
      tone: "open",
      label: problem.direct ? "You accepted this job" : "The vendor picked you",
    };
  }
  if (problem.state.status === "open") {
    return { tone: "pending", label: "No decision yet" };
  }
  return {
    tone: "closed",
    label: problem.state.taken ? "Not picked" : "Problem closed",
  };
}

async function PickedCard({
  problemId,
  accepted = false,
}: {
  readonly problemId: string;
  readonly accepted?: boolean;
}) {
  const result = await getJobForProblem(problemId);
  if (!result.ok) {
    switch (result.error.code) {
      case "unauthenticated":
        return redirect("/sign-in");
      case "not-found":
        return notFound();
      case "unavailable":
        return (
          <Card title="Job">
            <p>We could not load the job. Reload the page.</p>
          </Card>
        );
    }
  }
  const job = result.value;
  return job ? (
    <Card title="Job">
      <p>
        {accepted
          ? `${job.developerName} accepted this job from ${job.businessName}.`
          : `${job.businessName} picked ${job.developerName} for this problem.`}
      </p>
      <p>
        <Link className="text-link" href={`/jobs/${job.id.value}`}>
          Open the job
        </Link>
      </p>
    </Card>
  ) : null;
}

async function OwnerSection({
  problem,
  after,
}: {
  readonly problem: Problem;
  readonly after: unknown;
}) {
  const id = problem.id.value;
  const result = await listApplicants(id, { after });
  const open = problem.state.status === "open";
  return (
    <>
      {isTaken(problem) ? <PickedCard problemId={id} /> : null}
      {problem.state.status === "open" ? (
        <Card title="Manage">
          <p>
            <Link className="text-link" href={`/problems/${id}/edit`}>
              Edit problem
            </Link>
          </p>
          <CloseProblemForm problemId={id} />
        </Card>
      ) : null}
      {problem.state.status === "closed" && !problem.state.taken ? (
        <Card title="Problem closed" focusTarget="result">
          <p>This problem is closed. It accepts no new applications.</p>
        </Card>
      ) : null}
      <h2>Applicants</h2>
      {after ? (
        <p>
          <Link className="text-link" href={`/problems/${id}`}>
            Show newest
          </Link>
        </p>
      ) : null}
      {!result.ok ? (
        <p>{listFailure(result.error)}</p>
      ) : result.value.items.length === 0 ? (
        <EmptyState
          title={after ? "Nothing on this page" : "No applicants yet"}
          titleAs="h3"
        >
          {after
            ? "There are no older items. Show the newest items."
            : "This list will show applications from developers."}
        </EmptyState>
      ) : (
        <>
          <ApplicationList>
            {result.value.items.map((applicant) => (
              <ApplicationItem
                key={applicant.developerId.value}
                heading={
                  <Link href={`/profiles/${applicant.developerId.value}`}>
                    {applicant.developerName}
                  </Link>
                }
                meta={`Applied ${formatDate(applicant.appliedAt)}`}
              >
                {applicant.message}
                {open ? (
                  <PickDeveloperForm
                    problemId={id}
                    developerId={applicant.developerId.value}
                    developerName={applicant.developerName}
                  />
                ) : null}
              </ApplicationItem>
            ))}
          </ApplicationList>
          <Pagination
            nextHref={
              result.value.next === null
                ? undefined
                : `/problems/${id}?after=${result.value.next}`
            }
          />
        </>
      )}
    </>
  );
}

async function DeveloperSection({ problem }: { readonly problem: Problem }) {
  const result = await getOwnApplication(problem.id.value);
  if (!result.ok) {
    switch (result.error.code) {
      case "unauthenticated":
        return redirect("/sign-in");
      case "not-found":
        return notFound();
      case "unavailable":
        return (
          <Card title="Your application">
            <p>We could not check your application. Reload the page.</p>
          </Card>
        );
    }
  }
  const taken = isTaken(problem);
  if (result.value) {
    const job = taken ? await getJobForProblem(problem.id.value) : null;
    return (
      <>
        {taken ? <PickedCard problemId={problem.id.value} /> : null}
        <CancellationRecord
          problemId={problem.id.value}
          businessId={problem.businessId.value}
        />
        <Card title="Your application" focusTarget="result">
          {job?.ok === true && job.value === null ? (
            <p>The vendor picked another developer.</p>
          ) : null}
          <p className="application__message">{result.value.message}</p>
          <p className="meta">
            You applied {formatDate(result.value.appliedAt)}.
          </p>
          <p>
            <Link className="text-link" href="/applications">
              See all your applications
            </Link>
          </p>
        </Card>
      </>
    );
  }
  return problem.state.status === "open" ? (
    <>
      <CancellationRecord
        problemId={problem.id.value}
        businessId={problem.businessId.value}
      />
      <ApplyForm
        problemId={problem.id.value}
        termsVersion={problem.termsVersion}
        maxLength={applicationLimits.message}
      />
    </>
  ) : (
    <Card title="Apply" focusTarget="result">
      <p>
        {taken
          ? "This problem is taken. It accepts no new applications."
          : "This problem is closed. It accepts no new applications."}
      </p>
    </Card>
  );
}

async function hasApplicants(problemId: string): Promise<boolean> {
  const result = await listApplicants(problemId, {});
  return result.ok && result.value.items.length > 0;
}

export function EditOwnProblemScreen({
  params,
}: {
  readonly params: Promise<{ readonly problemId: string }>;
}) {
  return (
    <EditProblemScreen params={params} hasApplicants={hasApplicants} />
  );
}

export async function ProblemScreen({
  params,
  searchParams,
}: {
  readonly params: Promise<{ readonly problemId: string }>;
  readonly searchParams: SearchParams;
}) {
  const member = await getMember();
  if (!member) {
    return (
      <PageNotice
        title="Problem"
        message="Problems are not available now."
      />
    );
  }
  const { problemId } = await params;
  const found = await getProblem(problemId);
  if (!found.ok) {
    switch (found.error.code) {
      case "unauthenticated":
        return redirect("/sign-in");
      case "not-found":
        return notFound();
      case "unavailable":
        return (
          <PageNotice
            title="Problem"
            message="We could not load this problem. Wait a moment, then reload the page."
          />
        );
    }
  }
  const problem = found.value;
  const { after } = await searchParams;
  return (
    <SiteShell>
      <ProblemDetails problem={problem} />
      {problem.sentTo ? (
        <SentJobSection
          problemId={problem.id.value}
          state={problem.state}
          recipient={problem.sentTo}
          businessName={problem.businessName}
          viewer={
            problem.businessId.value === member.id.value
              ? "business"
              : "developer"
          }
          jobCard={
            isTaken(problem) ? (
              <PickedCard problemId={problem.id.value} accepted />
            ) : null
          }
          record={
            problem.businessId.value === member.id.value ? null : (
              <CancellationRecord
                problemId={problem.id.value}
                businessId={problem.businessId.value}
              />
            )
          }
        />
      ) : (
        <>
          {problem.businessId.value === member.id.value ? (
            <OwnerSection problem={problem} after={after} />
          ) : null}
          {member.role === "developer" ? (
            <DeveloperSection problem={problem} />
          ) : null}
        </>
      )}
      {problem.businessId.value === member.id.value ? null : (
        <ReportSection
          key={problem.id.value}
          kind="problem"
          targetId={problem.id.value}
        />
      )}
    </SiteShell>
  );
}

export async function OwnApplicationsScreen({
  searchParams,
}: {
  readonly searchParams: SearchParams;
}) {
  const title = "My applications";
  const member = await getMember();
  if (!member) {
    return (
      <PageNotice
        title={title}
        message="Applications are not available now."
      />
    );
  }
  if (member.role !== "developer") {
    return (
      <PageNotice
        title={title}
        message="Only developer accounts apply to problems. Your account is a vendor account. To help, sign out and make a developer account with a different email address."
        link={{ href: "/my-problems", label: "Go to my problems" }}
      />
    );
  }
  const { after } = await searchParams;
  const result = await listOwnApplications({ after });
  if (!result.ok) {
    return (
      <PageNotice
        title={title}
        message={listFailure(result.error)}
        currentPath="/applications"
        link={{ href: "/applications", label: "Show my newest applications" }}
      />
    );
  }
  const { items, next } = result.value;
  return (
    <SiteShell currentPath="/applications">
      <h1>{title}</h1>
      {after ? (
        <p>
          <Link className="text-link" href="/applications">
            Show newest
          </Link>
        </p>
      ) : null}
      {items.length === 0 ? (
        <EmptyState
          title={after ? "Nothing on this page" : "No applications yet"}
          action={
            after ? undefined : (
              <Link className="text-link" href="/problems">
                Browse open problems
              </Link>
            )
          }
        >
          {after
            ? "There are no older items. Show the newest items."
            : undefined}
        </EmptyState>
      ) : (
        <ApplicationList>
          {items.map((application) => (
            <ApplicationItem
              key={application.problemId.value}
              headingAs="h2"
              heading={
                <Link href={`/problems/${application.problemId.value}`}>
                  {application.problem.title}
                </Link>
              }
              status={outcome(application)}
              meta={`${ticketLabel(application.problem.ticketNumber)} · ${formatReward(application.problem.rewardUsd)} · ${application.problem.direct ? "Accepted" : "Applied"} ${formatDate(application.appliedAt)}`}
            >
              {application.problem.direct
                ? "A vendor sent you this job."
                : application.message}
              {application.job ? (
                <p>
                  <Link
                    className="text-link"
                    href={`/jobs/${application.job.id.value}`}
                  >
                    Open the job
                  </Link>
                </p>
              ) : null}
            </ApplicationItem>
          ))}
        </ApplicationList>
      )}
      <Pagination
        nextHref={next === null ? undefined : `/applications?after=${next}`}
      />
    </SiteShell>
  );
}
