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
import type { Database } from "../../shared/database.types";
import { pageSize, toPage } from "../../shared/page";
import type { Client } from "../../shared/supabase/client";
import { signedInId } from "../../shared/supabase/signed-in";
import type { FindUserId } from "../../shared/supabase/user";
import {
  browseInput,
  ownProblemsInput,
  problemCategories,
  problemIdInput,
  problemInput,
} from "./schemas";

export type ProblemCategory = Database["public"]["Enums"]["problem_category"];

export type ProblemState =
  | { readonly status: "open" }
  | {
      readonly status: "closed";
      readonly closedAt: string;
      readonly taken: boolean;
    };

export interface ProblemSummary {
  readonly id: Id<"problem">;
  readonly businessId: Id<"account">;
  readonly businessName: string;
  readonly title: string;
  readonly summary: string;
  readonly rewardUsd: number;
  readonly category: ProblemCategory;
  readonly postedAt: string;
  readonly state: ProblemState;
}

export interface Problem extends ProblemSummary {
  readonly description: string;
  readonly doneWhen: string;
  readonly termsVersion: number;
}

export type ProblemField = keyof z.infer<typeof problemInput>;
export type BrowseField = keyof z.infer<typeof browseInput>;
export type OwnProblemsField = keyof z.infer<typeof ownProblemsInput>;

export interface ProblemClosed {
  readonly code: "problem-closed";
}

export interface TermsLocked {
  readonly code: "terms-locked";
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
  | RateLimited
  | Unavailable;

export type CloseProblemError =
  | Unauthenticated
  | NotFound
  | ProblemClosed
  | Unavailable;

export type UpdateProblemError =
  | InvalidInput<ProblemField>
  | TermsLocked
  | CloseProblemError;

const sharedColumns =
  "id, ordinal, business_id, title, reward_usd, category, created_at, closed_at, taken, business:profiles!problems_business_id_fkey(display_name)";

const listColumns = `${sharedColumns}, summary` as const;

const columns = `${sharedColumns}, summary, description, done_when, terms_version` as const;

const summaryLength = 200;

const summaryRow = z.object({
  id: z.uuid(),
  ordinal: z.int(),
  business_id: z.uuid(),
  title: z.string(),
  summary: z.string(),
  reward_usd: z.int(),
  category: z.enum(problemCategories),
  created_at: z.string(),
  closed_at: z.string().nullable(),
  taken: z.boolean(),
  business: z.object({ display_name: z.string() }),
});

const problemRow = summaryRow.extend({
  description: z.string(),
  done_when: z.string(),
  terms_version: z.int(),
});

function shortened(summary: string): string {
  const characters = Array.from(summary);
  return characters.length > summaryLength
    ? `${characters.slice(0, summaryLength).join("")}…`
    : summary;
}

function toSummary(row: z.infer<typeof summaryRow>): ProblemSummary {
  return {
    id: { kind: "problem", value: row.id },
    businessId: { kind: "account", value: row.business_id },
    businessName: row.business.display_name,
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
  return {
    ...toSummary(row),
    description: row.description,
    doneWhen: row.done_when,
    termsVersion: row.terms_version,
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
  const { category, after } = parsed.data;
  const open = newest(client, after).is("closed_at", null);
  return manyProblems(
    await (category ? open.eq("category_filter", category) : open),
  );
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

function parseProblem(input: unknown) {
  const parsed = problemInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input" as const,
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const { doneWhen, rewardUsd, ...rest } = parsed.data;
  return succeed({ ...rest, done_when: doneWhen, reward_usd: rewardUsd });
}

export async function createProblemWith(
  client: Client,
  input: unknown,
): Promise<Result<Problem, CreateProblemError>> {
  const parsed = parseProblem(input);
  if (!parsed.ok) {
    return parsed;
  }
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const response = await client
    .from("problems")
    .insert(parsed.value)
    .select(columns)
    .single();
  if (response.error?.code === "42501") {
    return fail({ code: "forbidden" });
  }
  if (response.error?.code === "PT429") {
    return fail({ code: "rate-limited" });
  }
  const created = oneProblem(response);
  if (!created.ok) {
    return created;
  }
  return created.value
    ? succeed(created.value)
    : fail({ code: "unavailable" });
}

async function changeOpenProblem(
  client: Client,
  problemId: unknown,
  change: Database["public"]["Tables"]["problems"]["Update"],
): Promise<Result<Problem, CloseProblemError | TermsLocked>> {
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const id = problemIdInput.safeParse(problemId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const response = await client
    .from("problems")
    .update(change)
    .eq("id", id.data)
    .eq("business_id", own.value)
    .is("closed_at", null)
    .select(columns)
    .maybeSingle();
  if (response.error?.code === "PT423") {
    return fail({ code: "terms-locked" });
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
  const closedOwn =
    current.value.businessId.value === own.value &&
    current.value.state.status === "closed";
  return fail({ code: closedOwn ? "problem-closed" : "not-found" });
}

export async function updateProblemWith(
  client: Client,
  problemId: unknown,
  input: unknown,
): Promise<Result<Problem, UpdateProblemError>> {
  const parsed = parseProblem(input);
  return parsed.ok
    ? changeOpenProblem(client, problemId, parsed.value)
    : parsed;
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
  return fail(error.code === "terms-locked" ? { code: "unavailable" } : error);
}
