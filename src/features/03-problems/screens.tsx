import "server-only";
import type { Route } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  EmptyState,
  FilterBar,
  Pagination,
  ProblemCard,
  ProblemList,
  SelectField,
} from "../../shared/ui";
import { getMember, SiteShell } from "../01-accounts";
import { PublicProblemNotice } from "../07-public-pages";
import { getProfessorStatus } from "../09-professors";
import {
  categoryNames,
  formatDate,
  formatReward,
  headingNames,
  priorityNames,
  ticketLabel,
  typeNames,
} from "./format";
import { PageNotice } from "./page-notice";
import { problemBadge } from "./problem-badge";
import { ProblemForm, type SendProblem } from "./problem-form";
import type {
  BrowseProblemsError,
  ListOwnProblemsError,
  ProblemSummary,
} from "./problems";
import {
  problemCategories,
  problemLimits,
  ticketPriorities,
  ticketTypes,
} from "./schemas";
import { browseProblems, getProblem, listOwnProblems } from "./server";

type SearchParams = Promise<
  Readonly<Record<string, string | readonly string[] | undefined>>
>;

const categories = problemCategories.map((value) => ({
  value,
  label: categoryNames[value],
}));

const types = ticketTypes.map((value) => ({
  value,
  label: typeNames[value],
}));

const priorities = ticketPriorities.map((value) => ({
  value,
  label: priorityNames[value],
}));

const unavailable = "Problems are not available now.";

function listFailure(
  error: BrowseProblemsError | ListOwnProblemsError,
): string {
  switch (error.code) {
    case "unauthenticated":
      return redirect("/sign-in");
    case "invalid-input":
      return "That filter or page link is not valid.";
    case "unavailable":
      return "We could not load problems. Wait a moment, then reload the page.";
  }
}

function problemMeta(problem: ProblemSummary, showBusiness: boolean): string {
  return [
    ticketLabel(problem.ticketNumber),
    ...headingNames(problem.heading),
    categoryNames[problem.category],
    ...(showBusiness ? [problem.businessName] : []),
    formatDate(problem.postedAt),
  ].join(" · ");
}

export async function BrowseProblemsScreen({
  searchParams,
}: {
  readonly searchParams: SearchParams;
}) {
  const title = "Open problems";
  const member = await getMember();
  if (!member) {
    return <PageNotice title={title} message={unavailable} />;
  }
  const { category, type, after } = await searchParams;
  const result = await browseProblems({ category, type, after });
  if (!result.ok) {
    return (
      <PageNotice
        title={title}
        message={listFailure(result.error)}
        currentPath="/problems"
        link={{ href: "/problems", label: "Show all open problems" }}
      />
    );
  }
  const chosen = categories.find(({ value }) => value === category)?.value;
  const chosenType = types.find(({ value }) => value === type)?.value;
  const filter = new URLSearchParams({
    ...(chosen && { category: chosen }),
    ...(chosenType && { type: chosenType }),
  });
  const filtering = filter.size > 0;
  const all: Route = "/problems";
  const filtered: Route = filtering ? `/problems?${filter.toString()}` : all;
  const next: Route | undefined =
    result.value.next === null
      ? undefined
      : `/problems?${new URLSearchParams([...filter, ["after", result.value.next]]).toString()}`;
  return (
    <SiteShell currentPath="/problems">
      <h1>{title}</h1>
      <FilterBar
        key={filter.toString()}
        action={all}
        label="Filter problems"
        clearHref={filtering ? all : undefined}
      >
        <SelectField
          name="category"
          label="Category"
          options={categories}
          placeholder="All categories"
          defaultValue={chosen ?? ""}
        />
        <SelectField
          name="type"
          label="Type"
          options={types}
          placeholder="All types"
          defaultValue={chosenType ?? ""}
        />
      </FilterBar>
      {after ? (
        <p>
          <Link className="text-link" href={filtered}>
            Show newest
          </Link>
        </p>
      ) : null}
      {result.value.items.length === 0 ? (
        <EmptyState title={after ? "Nothing on this page" : "No open problems"}>
          {after
            ? "There are no older items. Show the newest items."
            : filtering
              ? "These filters find no open problems. Select different filters."
              : "Look again later."}
        </EmptyState>
      ) : (
        <ProblemList>
          {result.value.items.map((problem) => (
            <ProblemCard
              key={problem.id.value}
              href={`/problems/${problem.id.value}`}
              title={problem.title}
              reward={formatReward(problem.rewardUsd)}
              status={{ tone: "open", label: "Open" }}
              summary={problem.summary}
              meta={problemMeta(problem, true)}
            />
          ))}
        </ProblemList>
      )}
      <Pagination nextHref={next} />
    </SiteShell>
  );
}

export async function OwnProblemsScreen({
  searchParams,
}: {
  readonly searchParams: SearchParams;
}) {
  const title = "My problems";
  const member = await getMember();
  if (!member) {
    return <PageNotice title={title} message={unavailable} />;
  }
  if (member.role !== "business") {
    return (
      <PageNotice
        title={title}
        message="Only vendor accounts post problems. Your account is a developer account."
        link={{ href: "/problems", label: "Browse open problems" }}
      />
    );
  }
  const { after } = await searchParams;
  const result = await listOwnProblems({ after });
  if (!result.ok) {
    return (
      <PageNotice
        title={title}
        message={listFailure(result.error)}
        currentPath="/my-problems"
        link={{ href: "/my-problems", label: "Show my newest problems" }}
      />
    );
  }
  const { items, next } = result.value;
  return (
    <SiteShell currentPath="/my-problems">
      <h1>{title}</h1>
      <p>
        <Link className="button button--primary" href="/problems/new">
          Post a problem
        </Link>
      </p>
      {after ? (
        <p>
          <Link className="text-link" href="/my-problems">
            Show newest
          </Link>
        </p>
      ) : null}
      {items.length === 0 ? (
        <EmptyState title={after ? "Nothing on this page" : "No problems yet"}>
          {after
            ? "There are no older items. Show the newest items."
            : "Post a problem. Then developers can apply to solve it."}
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
              meta={
                problem.sentTo
                  ? `${problemMeta(problem, false)} · Sent to ${problem.sentTo.name}`
                  : problemMeta(problem, false)
              }
            />
          ))}
        </ProblemList>
      )}
      <Pagination
        nextHref={next === null ? undefined : `/my-problems?after=${next}`}
      />
    </SiteShell>
  );
}

async function isProfessor(): Promise<boolean> {
  const result = await getProfessorStatus();
  return result.ok && result.value === "approved";
}

export async function NewProblemScreen() {
  const title = "Post a problem";
  const member = await getMember();
  if (!member) {
    return <PageNotice title={title} message={unavailable} />;
  }
  if (member.role !== "business") {
    return (
      <PageNotice
        title={title}
        message="Only vendor accounts can post problems. Your account is a developer account. To ask for help, sign out and make a vendor account with a different email address."
        link={{ href: "/problems", label: "Browse open problems" }}
      />
    );
  }
  return (
    <SiteShell>
      <PublicProblemNotice accountId={member.id.value} />
      <ProblemForm
        heading={title}
        submitLabel="Post problem"
        problemId={null}
        categories={categories}
        types={types}
        priorities={priorities}
        canBeUnpaid={await isProfessor()}
        limits={problemLimits}
        backHref="/my-problems"
        backLabel="Go to my problems"
      />
    </SiteShell>
  );
}

export async function SendProblemForm({
  heading,
  send,
  backHref,
}: {
  readonly heading: string;
  readonly send: SendProblem;
  readonly backHref: `/neighbors/${string}`;
}) {
  return (
    <ProblemForm
      heading={heading}
      submitLabel="Send job"
      problemId={null}
      send={send}
      categories={categories}
      types={types}
      priorities={priorities}
      canBeUnpaid={await isProfessor()}
      limits={problemLimits}
      backHref={backHref}
      backLabel="Go back to the page"
    />
  );
}

export async function EditProblemScreen({
  params,
  hasApplicants,
}: {
  readonly params: Promise<{ readonly problemId: string }>;
  readonly hasApplicants: (problemId: string) => Promise<boolean>;
}) {
  const title = "Edit problem";
  const member = await getMember();
  if (!member) {
    return <PageNotice title={title} message={unavailable} />;
  }
  const { problemId } = await params;
  const result = await getProblem(problemId);
  if (!result.ok) {
    switch (result.error.code) {
      case "unauthenticated":
        return redirect("/sign-in");
      case "not-found":
        return notFound();
      case "unavailable":
        return (
          <PageNotice
            title={title}
            message="We could not load this problem. Wait a moment, then reload the page."
          />
        );
    }
  }
  const problem = result.value;
  if (problem.businessId.value !== member.id.value) {
    notFound();
  }
  const back = `/problems/${problem.id.value}` as const;
  if (problem.sentTo) {
    return (
      <PageNotice
        title={title}
        message="You cannot edit a job that you sent. To change it, withdraw it and send a new one."
        link={{ href: back, label: "Go to the job" }}
      />
    );
  }
  if (problem.state.status === "closed") {
    return (
      <PageNotice
        title={title}
        message={
          problem.state.taken
            ? "This problem is taken. You cannot edit it."
            : "This problem is closed. You cannot edit it."
        }
        link={{ href: back, label: "Go to the problem" }}
      />
    );
  }
  return (
    <SiteShell>
      <PublicProblemNotice accountId={member.id.value} />
      <ProblemForm
        heading={title}
        submitLabel="Save changes"
        problemId={problem.id.value}
        values={{
          title: problem.title,
          description: problem.description,
          doneWhen: problem.doneWhen,
          rewardUsd: problem.rewardUsd,
          category: problem.category,
          ticket: problem.ticket,
        }}
        termsLocked={await hasApplicants(problem.id.value)}
        categories={categories}
        types={types}
        priorities={priorities}
        canBeUnpaid={problem.rewardUsd === null || (await isProfessor())}
        limits={problemLimits}
        backHref={back}
        backLabel="Go to the problem"
      />
    </SiteShell>
  );
}
