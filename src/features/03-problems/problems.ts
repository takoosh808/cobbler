import { z } from "zod";
import {
  fail,
  succeed,
  type Forbidden,
  type Id,
  type InvalidInput,
  type NotFound,
  type Page,
  type RateLimited,
  type Result,
  type Unauthenticated,
  type Unavailable,
} from "../../shared";
import { Constants, type Database } from "../../shared/database.types";
import { pageSize, toPage } from "../../shared/page";
import type { Client } from "../../shared/supabase/client";
import { signedInId } from "../../shared/supabase/signed-in";
import type { FindUserId } from "../../shared/supabase/user";
import {
  browseInput,
  legacyProblemInput,
  ownProblemsInput,
  problemCategories,
  problemIdInput,
  problemInput,
  seenAtInput,
  ticketPriorities,
  ticketTypes,
} from "./schemas";

export type ProblemCategory = Database["public"]["Enums"]["problem_category"];

export type TicketType = Database["public"]["Enums"]["ticket_type"];

export type TicketPriority = Database["public"]["Enums"]["ticket_priority"];

export interface TicketHeading {
  readonly type: TicketType;
  readonly priority: TicketPriority;
}

export type Ticket = {
  readonly priority: TicketPriority;
  readonly expectedResult: string;
  readonly technology: string | null;
  readonly link: string | null;
} & (
  | { readonly type: "bug"; readonly stepsToReproduce: string }
  | { readonly type: Exclude<TicketType, "bug"> }
);

export type ProblemState =
  | { readonly status: "open" }
  | {
      readonly status: "closed";
      readonly closedAt: string;
      readonly taken: boolean;
    };

export interface Recipient {
  readonly id: Id<"account">;
  readonly name: string;
  readonly refused: boolean;
  readonly job: Database["public"]["Enums"]["job_state"] | null;
}

export interface ProblemSummary {
  readonly id: Id<"problem">;
  readonly businessId: Id<"account">;
  readonly businessName: string;
  readonly sentTo: Recipient | null;
  readonly ticketNumber: number;
  readonly heading: TicketHeading | null;
  readonly title: string;
  readonly summary: string;
  readonly rewardUsd: number | null;
  readonly category: ProblemCategory;
  readonly postedAt: string;
  readonly state: ProblemState;
}

export interface Problem extends ProblemSummary {
  readonly description: string;
  readonly doneWhen: string;
  readonly termsVersion: number;
  readonly updatedAt: string;
  readonly ticket: Ticket | null;
}

export type ProblemField =
  | keyof z.infer<typeof problemInput>
  | "stepsToReproduce";
export type BrowseField = keyof z.infer<typeof browseInput>;
export type OwnProblemsField = keyof z.infer<typeof ownProblemsInput>;

export interface ProblemClosed {
  readonly code: "problem-closed";
}

export interface ProblemChanged {
  readonly code: "problem-changed";
}

export interface TermsLocked {
  readonly code: "terms-locked";
}

export interface NotProfessor {
  readonly code: "not-professor";
}

export type GetProblemError = Unauthenticated | NotFound | Unavailable;

export type BrowseProblemsError =
  | InvalidInput<BrowseField>
  | Unauthenticated
  | Unavailable;

export type ListOwnProblemsError =
  | InvalidInput<OwnProblemsField>
  | Unauthenticated
  | Unavailable;

export type CreateProblemError =
  | InvalidInput<ProblemField>
  | Unauthenticated
  | Forbidden
  | NotProfessor
  | NotFound
  | RateLimited
  | Unavailable;

export type CloseProblemError =
  | Unauthenticated
  | NotFound
  | ProblemClosed
  | Unavailable;

export type UpdateProblemError =
  | InvalidInput<ProblemField>
  | ProblemChanged
  | TermsLocked
  | NotProfessor
  | CloseProblemError;

const sharedColumns =
  "id, ordinal, business_id, ticket_number, type, priority, title, reward_usd, category, created_at, closed_at, taken, business:profiles!problems_business_id_fkey(display_name), sent_to, refused_at, recipient:profiles!problems_sent_to_fkey(display_name), jobs(state)";

const listColumns = `${sharedColumns}, summary` as const;

const columns =
  `${sharedColumns}, summary, description, done_when, terms_version, expected_result, steps_to_reproduce, technology, link_url, updated_at` as const;

const summaryLength = 200;

const summaryRow = z.object({
  id: z.uuid(),
  ordinal: z.int(),
  business_id: z.uuid(),
  ticket_number: z.int(),
  type: z.enum(ticketTypes).nullable(),
  priority: z.enum(ticketPriorities).nullable(),
  title: z.string(),
  summary: z.string(),
  reward_usd: z.int().nullable(),
  category: z.enum(problemCategories),
  created_at: z.string(),
  closed_at: z.string().nullable(),
  taken: z.boolean(),
  business: z.object({ display_name: z.string() }),
  sent_to: z.uuid().nullable(),
  refused_at: z.string().nullable(),
  recipient: z.object({ display_name: z.string() }).nullable(),
  jobs: z.array(z.object({ state: z.enum(Constants.public.Enums.job_state) })),
});

const extras = {
  priority: z.enum(ticketPriorities),
  expected_result: z.string(),
  technology: z.string().nullable(),
  link_url: z.string().nullable(),
};

export const ticketRow = z.union([
  z.object({ type: z.null() }),
  z.object({
    ...extras,
    type: z.literal("bug"),
    steps_to_reproduce: z.string(),
  }),
  z.object({ ...extras, type: z.enum(ticketTypes).exclude(["bug"]) }),
]);

export function toTicket(row: z.infer<typeof ticketRow>): Ticket | null {
  if (row.type === null) {
    return null;
  }
  const shared = {
    priority: row.priority,
    expectedResult: row.expected_result,
    technology: row.technology,
    link: row.link_url,
  };
  return row.type === "bug"
    ? { ...shared, type: row.type, stepsToReproduce: row.steps_to_reproduce }
    : { ...shared, type: row.type };
}

const problemRow = summaryRow
  .omit({ type: true, priority: true })
  .extend({
    description: z.string(),
    done_when: z.string(),
    terms_version: z.int(),
    updated_at: z.string(),
  })
  .and(ticketRow);

function shortened(summary: string): string {
  const characters = Array.from(summary);
  return characters.length > summaryLength
    ? `${characters.slice(0, summaryLength).join("")}…`
    : summary;
}

function toRecipient(row: z.infer<typeof summaryRow>): Recipient | null {
  return row.sent_to === null || row.recipient === null
    ? null
    : {
        id: { kind: "account", value: row.sent_to },
        name: row.recipient.display_name,
        refused: row.refused_at !== null,
        job: row.jobs[0]?.state ?? null,
      };
}

function toSummary(row: z.infer<typeof summaryRow>): ProblemSummary {
  return {
    id: { kind: "problem", value: row.id },
    businessId: { kind: "account", value: row.business_id },
    businessName: row.business.display_name,
    sentTo: toRecipient(row),
    ticketNumber: row.ticket_number,
    heading:
      row.type === null || row.priority === null
        ? null
        : { type: row.type, priority: row.priority },
    title: row.title,
    summary: shortened(row.summary),
    rewardUsd: row.reward_usd,
    category: row.category,
    postedAt: row.created_at,
    state:
      row.closed_at === null
        ? { status: "open" }
        : { status: "closed", closedAt: row.closed_at, taken: row.taken },
  };
}

function toProblem(row: z.infer<typeof problemRow>): Problem {
  const ticket = toTicket(row);
  return {
    ...toSummary({
      ...row,
      type: ticket?.type ?? null,
      priority: ticket?.priority ?? null,
    }),
    ticket,
    description: row.description,
    doneWhen: row.done_when,
    termsVersion: row.terms_version,
    updatedAt: row.updated_at,
  };
}

interface Reply {
  readonly data: unknown;
  readonly error: unknown;
}

function oneProblem(response: Reply): Result<Problem | null, Unavailable> {
  const parsed = problemRow.nullable().safeParse(response.data);
  if (response.error || !parsed.success) {
    return fail({ code: "unavailable" });
  }
  return succeed(parsed.data && toProblem(parsed.data));
}

function manyProblems(
  response: Reply,
): Result<Page<ProblemSummary>, Unavailable> {
  const parsed = z.array(summaryRow).safeParse(response.data);
  if (response.error || !parsed.success) {
    return fail({ code: "unavailable" });
  }
  return succeed(toPage(parsed.data, toSummary));
}

function newest(client: Client, after: number | undefined) {
  const query = client
    .from("problems")
    .select(listColumns)
    .order("ordinal", { ascending: false })
    .limit(pageSize + 1);
  return after === undefined ? query : query.lt("ordinal", after);
}

async function readProblem(
  client: Client,
  id: string,
): Promise<Result<Problem, NotFound | Unavailable>> {
  const found = oneProblem(
    await client.from("problems").select(columns).eq("id", id).maybeSingle(),
  );
  if (!found.ok) {
    return found;
  }
  return found.value ? succeed(found.value) : fail({ code: "not-found" });
}

export async function getProblemWith(
  client: Client,
  problemId: unknown,
  findUser?: FindUserId,
): Promise<Result<Problem, GetProblemError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const id = problemIdInput.safeParse(problemId);
  return id.success
    ? readProblem(client, id.data)
    : fail({ code: "not-found" });
}

export async function browseProblemsWith(
  client: Client,
  input: unknown,
  findUser?: FindUserId,
): Promise<Result<Page<ProblemSummary>, BrowseProblemsError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const parsed = browseInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const { category, type, after } = parsed.data;
  let open = newest(client, after)
    .is("closed_at", null)
    .eq("is_direct", false);
  if (category) {
    open = open.eq("category_filter", category);
  }
  if (type) {
    open = open.eq("type_filter", type);
  }
  return manyProblems(await open);
}

export async function listOwnProblemsWith(
  client: Client,
  input: unknown,
  findUser?: FindUserId,
): Promise<Result<Page<ProblemSummary>, ListOwnProblemsError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const parsed = ownProblemsInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  return manyProblems(
    await newest(client, parsed.data.after).eq("business_id", own.value),
  );
}

export async function listSentProblemsWith(
  client: Client,
  input: unknown,
  findUser?: FindUserId,
): Promise<Result<Page<ProblemSummary>, ListOwnProblemsError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const parsed = ownProblemsInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  return manyProblems(
    await newest(client, parsed.data.after)
      .eq("sent_to", own.value),
  );
}

export async function hasWaitingProblemsWith(
  client: Client,
  findUser?: FindUserId,
): Promise<Result<boolean, Unauthenticated | Unavailable>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const waiting = await client
    .from("problems")
    .select("id")
    .eq("sent_to", own.value)
    .is("closed_at", null)
    .limit(1);
  return waiting.error
    ? fail({ code: "unavailable" })
    : succeed(waiting.data.length > 0);
}

function invalidProblem(error: z.ZodError<object>) {
  return fail({
    code: "invalid-input" as const,
    fields: z.flattenError(error).fieldErrors,
  });
}

function parseTicket(input: unknown) {
  const parsed = problemInput.safeParse(input);
  if (!parsed.success) {
    return invalidProblem(parsed.error);
  }
  const { doneWhen, rewardUsd, expectedResult, link, ...rest } = parsed.data;
  const { stepsToReproduce, type, ...fields } = {
    stepsToReproduce: null,
    ...rest,
  };
  return succeed({
    ...fields,
    type,
    done_when: doneWhen,
    reward_usd: rewardUsd,
    expected_result: expectedResult,
    steps_to_reproduce: stepsToReproduce,
    link_url: link,
  });
}

const untyped = z.object({ type: z.undefined().optional() });

function parseChange(input: unknown) {
  if (!untyped.safeParse(input).success) {
    return parseTicket(input);
  }
  const parsed = legacyProblemInput.safeParse(input);
  if (!parsed.success) {
    return invalidProblem(parsed.error);
  }
  const { doneWhen, rewardUsd, ...rest } = parsed.data;
  return succeed({ ...rest, done_when: doneWhen, reward_usd: rewardUsd });
}

export async function createProblemWith(
  client: Client,
  input: unknown,
  sentTo?: string,
): Promise<Result<Problem, CreateProblemError>> {
  const parsed = parseTicket(input);
  if (!parsed.ok) {
    return parsed;
  }
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const response = await client
    .from("problems")
    .insert({ ...parsed.value, ...(sentTo !== undefined && { sent_to: sentTo }) })
    .select(columns)
    .single();
  if (response.error?.code === "42501") {
    return fail(refusedInsert(parsed.value.reward_usd));
  }
  if (response.error?.code === "PT429") {
    return fail({ code: "rate-limited" });
  }
  if (response.error?.code === "PT404") {
    return fail({ code: "not-found" });
  }
  const created = oneProblem(response);
  if (!created.ok) {
    return created;
  }
  return created.value
    ? succeed(created.value)
    : fail({ code: "unavailable" });
}

function refusedInsert(rewardUsd: number | null) {
  return { code: rewardUsd === null ? "not-professor" : "forbidden" } as const;
}

async function changeOpenProblem(
  client: Client,
  problemId: unknown,
  change: Database["public"]["Tables"]["problems"]["Update"],
  seenAt?: string,
): Promise<Result<Problem, UpdateProblemError>> {
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const id = problemIdInput.safeParse(problemId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const open = client
    .from("problems")
    .update(change)
    .eq("id", id.data)
    .eq("business_id", own.value)
    .is("closed_at", null);
  const response = await (
    seenAt === undefined ? open : open.eq("updated_at", seenAt)
  )
    .select(columns)
    .maybeSingle();
  if (response.error?.code === "PT423") {
    return fail({ code: "terms-locked" });
  }
  if (response.error?.code === "42501" && change.reward_usd === null) {
    return fail({ code: "not-professor" });
  }
  const changed = oneProblem(response);
  if (!changed.ok) {
    return changed;
  }
  if (changed.value) {
    return succeed(changed.value);
  }
  const current = await readProblem(client, id.data);
  if (!current.ok) {
    return current;
  }
  if (current.value.businessId.value !== own.value) {
    return fail({ code: "not-found" });
  }
  if (current.value.state.status === "closed") {
    return fail({ code: "problem-closed" });
  }
  return fail({ code: seenAt === undefined ? "not-found" : "problem-changed" });
}

export async function updateProblemWith(
  client: Client,
  problemId: unknown,
  seenAt: unknown,
  input: unknown,
): Promise<Result<Problem, UpdateProblemError>> {
  const parsed = parseChange(input);
  if (!parsed.ok) {
    return parsed;
  }
  const seen = seenAtInput.safeParse(seenAt);
  return seen.success
    ? changeOpenProblem(client, problemId, parsed.value, seen.data)
    : fail({ code: "problem-changed" });
}

export async function closeProblemWith(
  client: Client,
  problemId: unknown,
): Promise<Result<Problem, CloseProblemError>> {
  const closed = await changeOpenProblem(client, problemId, {
    closed_at: new Date().toISOString(),
  });
  if (closed.ok) {
    return closed;
  }
  const { error } = closed;
  switch (error.code) {
    case "unauthenticated":
    case "not-found":
    case "problem-closed":
    case "unavailable":
      return fail(error);
    default:
      return fail({ code: "unavailable" });
  }
}
