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
import { pageSize, toPage } from "../../shared/page";
import type { Client } from "../../shared/supabase/client";
import { signedInId } from "../../shared/supabase/signed-in";
import type { FindUserId } from "../../shared/supabase/user";
import {
  getProblemWith,
  type GetProblemError,
  type Problem,
  type ProblemClosed,
  type ProblemState,
} from "../03-problems/problems";
import { problemIdInput } from "../03-problems/schemas";
import { applicationInput, applicationPageInput } from "./schemas";

export interface Application {
  readonly problemId: Id<"problem">;
  readonly developerId: Id<"account">;
  readonly message: string;
  readonly appliedAt: string;
}

export interface OwnApplication extends Application {
  readonly job: {
    readonly id: Id<"job">;
    readonly cancelled: boolean;
    readonly completed: boolean;
  } | null;
  readonly problem: {
    readonly title: string;
    readonly direct: boolean;
    readonly ticketNumber: number;
    readonly rewardUsd: number | null;
    readonly state: ProblemState;
  };
}

export interface Applicant extends Application {
  readonly developerName: string;
}

export type ApplicationField = keyof z.infer<typeof applicationInput>;
export type ApplicationPageField = keyof z.infer<typeof applicationPageInput>;

export type ApplyError =
  | InvalidInput<ApplicationField>
  | Unauthenticated
  | Forbidden
  | NotFound
  | ProblemClosed
  | { readonly code: "already-applied" }
  | { readonly code: "terms-changed" }
  | RateLimited
  | Unavailable;

export type GetOwnApplicationError =
  | Unauthenticated
  | NotFound
  | Unavailable;

export type ListOwnApplicationsError =
  | InvalidInput<ApplicationPageField>
  | Unauthenticated
  | Unavailable;

export type ListApplicantsError = ListOwnApplicationsError | NotFound;

const columns = "problem_id, developer_id, ordinal, message, created_at";

const applicationRow = z.object({
  problem_id: z.uuid(),
  developer_id: z.uuid(),
  ordinal: z.int(),
  message: z.string(),
  created_at: z.string(),
});

const ownRow = applicationRow.extend({
  problem: z.object({
    title: z.string(),
    ticket_number: z.int(),
    reward_usd: z.int().nullable(),
    closed_at: z.string().nullable(),
    taken: z.boolean(),
    is_direct: z.boolean(),
  }),
  jobs: z.array(z.object({ id: z.uuid(), state: z.string() })),
});

const ownColumns =
  `${columns}, problem:problems(title, ticket_number, reward_usd, closed_at, taken, is_direct), jobs(id, state)` as const;

const applicantRow = applicationRow.extend({
  developer: z.object({ display_name: z.string() }),
});

function toApplication(row: z.infer<typeof applicationRow>): Application {
  return {
    problemId: { kind: "problem", value: row.problem_id },
    developerId: { kind: "account", value: row.developer_id },
    message: row.message,
    appliedAt: row.created_at,
  };
}

function toOwnApplication(row: z.infer<typeof ownRow>): OwnApplication {
  const { title, ticket_number, reward_usd, closed_at, taken, is_direct } =
    row.problem;
  const [job] = row.jobs;
  return {
    ...toApplication(row),
    job: job
      ? {
          id: { kind: "job", value: job.id },
          cancelled: job.state === "cancelled",
          completed: job.state === "completed",
        }
      : null,
    problem: {
      title,
      direct: is_direct,
      ticketNumber: ticket_number,
      rewardUsd: reward_usd,
      state:
        closed_at === null
          ? { status: "open" }
          : { status: "closed", closedAt: closed_at, taken },
    },
  };
}

function toApplicant(row: z.infer<typeof applicantRow>): Applicant {
  return { ...toApplication(row), developerName: row.developer.display_name };
}

const refusals = {
  "42501": "forbidden",
  "23503": "not-found",
  "23505": "already-applied",
  PT409: "problem-closed",
  PT412: "terms-changed",
  PT429: "rate-limited",
} as const;

const refusal = z.enum(["42501", "23503", "23505", "PT409", "PT412", "PT429"]);

export async function applyToProblemWith(
  client: Client,
  problemId: unknown,
  input: unknown,
): Promise<Result<Application, ApplyError>> {
  const parsed = applicationInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const id = problemIdInput.safeParse(problemId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const response = await client
    .from("applications")
    .insert({
      problem_id: id.data,
      message: parsed.data.message,
      terms_version: parsed.data.termsVersion,
    })
    .select(columns)
    .single();
  const refused = refusal.safeParse(response.error?.code);
  if (refused.success) {
    return fail({ code: refusals[refused.data] });
  }
  const created = applicationRow.safeParse(response.data);
  return response.error || !created.success
    ? fail({ code: "unavailable" })
    : succeed(toApplication(created.data));
}

export async function getOwnApplicationWith(
  client: Client,
  problemId: unknown,
  findUser?: FindUserId,
): Promise<Result<Application | null, GetOwnApplicationError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const id = problemIdInput.safeParse(problemId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const response = await client
    .from("applications")
    .select(columns)
    .eq("problem_id", id.data)
    .eq("developer_id", own.value)
    .maybeSingle();
  const found = applicationRow.nullable().safeParse(response.data);
  return response.error || !found.success
    ? fail({ code: "unavailable" })
    : succeed(found.data && toApplication(found.data));
}

function parsePage(input: unknown) {
  const parsed = applicationPageInput.safeParse(input);
  return parsed.success
    ? succeed(parsed.data.after)
    : fail({
        code: "invalid-input" as const,
        fields: z.flattenError(parsed.error).fieldErrors,
      });
}

export async function listOwnApplicationsWith(
  client: Client,
  input: unknown,
  findUser?: FindUserId,
): Promise<Result<Page<OwnApplication>, ListOwnApplicationsError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const after = parsePage(input);
  if (!after.ok) {
    return after;
  }
  const query = client
    .from("applications")
    .select(ownColumns)
    .eq("developer_id", own.value)
    .order("ordinal", { ascending: false })
    .order("ordinal", { referencedTable: "jobs", ascending: false })
    .limit(1, { referencedTable: "jobs" })
    .limit(pageSize + 1);
  const response = await (after.value === undefined
    ? query
    : query.lt("ordinal", after.value));
  const rows = z.array(ownRow).safeParse(response.data);
  return response.error || !rows.success
    ? fail({ code: "unavailable" })
    : succeed(toPage(rows.data, toOwnApplication));
}

export async function listApplicantsWith(
  client: Client,
  problemId: unknown,
  input: unknown,
  findUser?: FindUserId,
  findProblem: () => Promise<Result<Problem, GetProblemError>> = () =>
    getProblemWith(client, problemId, findUser),
): Promise<Result<Page<Applicant>, ListApplicantsError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const after = parsePage(input);
  if (!after.ok) {
    return after;
  }
  const problem = await findProblem();
  if (!problem.ok) {
    return problem;
  }
  if (problem.value.businessId.value !== own.value) {
    return fail({ code: "not-found" });
  }
  const query = client
    .from("applications")
    .select(`${columns}, developer:profiles(display_name)`)
    .eq("problem_id", problem.value.id.value)
    .order("ordinal", { ascending: false })
    .limit(pageSize + 1);
  const response = await (after.value === undefined
    ? query
    : query.lt("ordinal", after.value));
  const rows = z.array(applicantRow).safeParse(response.data);
  return response.error || !rows.success
    ? fail({ code: "unavailable" })
    : succeed(toPage(rows.data, toApplicant));
}
