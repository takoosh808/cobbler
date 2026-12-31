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
import type { Role } from "../01-accounts/auth";
import { accountIdInput } from "../02-profiles/schemas";
import type { ProblemClosed } from "../03-problems/problems";
import { problemIdInput } from "../03-problems/schemas";
import {
  cancelledColumns,
  cancelledRow,
  completedColumns,
  completedRow,
  jobColumns,
  jobRow,
  toCancelledJob,
  toCompletedJob,
  toJob,
  type CancelledJob,
  type CompletedJob,
  type Job,
} from "./rows";
import {
  acceptInput,
  changesInput,
  jobIdInput,
  jobPageInput,
  submissionInput,
} from "./schemas";

export type SubmissionField = keyof z.infer<typeof submissionInput>;
export type ChangesField = keyof z.infer<typeof changesInput>;
export type AcceptField = keyof z.infer<typeof acceptInput>;
export type JobPageField = keyof z.infer<typeof jobPageInput>;

export interface InvalidState {
  readonly code: "invalid-state";
}

export interface NotAnApplicant {
  readonly code: "not-an-applicant";
}

export type PickError =
  | Unauthenticated
  | Forbidden
  | NotFound
  | ProblemClosed
  | NotAnApplicant
  | RateLimited
  | Unavailable;

export type JobStepError =
  | Unauthenticated
  | Forbidden
  | NotFound
  | InvalidState
  | Unavailable;

export type SubmitWorkError = InvalidInput<SubmissionField> | JobStepError;
export type RequestChangesError = InvalidInput<ChangesField> | JobStepError;
export type AcceptWorkError = InvalidInput<AcceptField> | JobStepError;
export type ConfirmPaymentError = JobStepError;
export type CancelJobError = JobStepError;

export type GetJobError = Unauthenticated | NotFound | Unavailable;

export type ListJobsError =
  | InvalidInput<JobPageField>
  | Unauthenticated
  | Unavailable;

export type ListCompletedJobsError = ListJobsError | NotFound;
export type ListCancelledJobsError = ListCompletedJobsError;
export type SummarizeCancellationsError = GetJobError;

export interface CancellationSummary {
  readonly count: number;
  readonly onThisProblem: boolean;
  readonly ownCancelledJobId: Id<"job"> | null;
}

const latestJob = z.array(z.object({ id: z.uuid(), state: z.string() }));

interface Reply {
  readonly data: unknown;
  readonly error: { readonly code: string } | null;
}

const stepRefusals = {
  "42501": "forbidden",
  PT404: "not-found",
  PT409: "invalid-state",
} as const;

const stepRefusal = z.enum(["42501", "PT404", "PT409"]);

const pickRefusals = {
  "42501": "forbidden",
  PT404: "not-found",
  PT409: "problem-closed",
  "23503": "not-an-applicant",
  PT429: "rate-limited",
} as const;

const pickRefusal = z.enum(["42501", "PT404", "PT409", "23503", "PT429"]);

function changedJob(response: Reply): Result<Job, Unavailable> {
  const parsed = jobRow.safeParse(response.data);
  return response.error || !parsed.success
    ? fail({ code: "unavailable" })
    : succeed(toJob(parsed.data));
}

function steppedJob(response: Reply): Result<Job, JobStepError> {
  const refused = stepRefusal.safeParse(response.error?.code);
  return refused.success
    ? fail({ code: stepRefusals[refused.data] })
    : changedJob(response);
}

function invalid<Input>(error: z.ZodError<Input>) {
  return fail({
    code: "invalid-input" as const,
    fields: z.flattenError(error).fieldErrors,
  });
}

async function actingOn(
  client: Client,
  jobId: unknown,
): Promise<Result<string, Unauthenticated | NotFound | Unavailable>> {
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const id = jobIdInput.safeParse(jobId);
  return id.success ? succeed(id.data) : fail({ code: "not-found" });
}

export async function pickDeveloperWith(
  client: Client,
  problemId: unknown,
  developerId: unknown,
): Promise<Result<Job, PickError>> {
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const problem = problemIdInput.safeParse(problemId);
  const developer = accountIdInput.safeParse(developerId);
  if (!problem.success) {
    return fail({ code: "not-found" });
  }
  if (!developer.success) {
    return fail({ code: "not-an-applicant" });
  }
  const response = await client
    .rpc("pick_developer", {
      target_problem: problem.data,
      target_developer: developer.data,
    })
    .select(jobColumns)
    .single();
  const refused = pickRefusal.safeParse(response.error?.code);
  return refused.success
    ? fail({ code: pickRefusals[refused.data] })
    : changedJob(response);
}

export async function submitWorkWith(
  client: Client,
  jobId: unknown,
  input: unknown,
): Promise<Result<Job, SubmitWorkError>> {
  const parsed = submissionInput.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const id = await actingOn(client, jobId);
  if (!id.ok) {
    return id;
  }
  const { revision, link, notes } = parsed.data;
  return steppedJob(
    await client
      .rpc("submit_work", {
        target_job: id.value,
        seen_revision: revision,
        link,
        notes,
      })
      .select(jobColumns)
      .single(),
  );
}

export async function requestChangesWith(
  client: Client,
  jobId: unknown,
  input: unknown,
): Promise<Result<Job, RequestChangesError>> {
  const parsed = changesInput.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const id = await actingOn(client, jobId);
  if (!id.ok) {
    return id;
  }
  return steppedJob(
    await client
      .rpc("request_changes", {
        target_job: id.value,
        seen_revision: parsed.data.revision,
        note: parsed.data.note,
      })
      .select(jobColumns)
      .single(),
  );
}

export async function acceptWorkWith(
  client: Client,
  jobId: unknown,
  input: unknown,
): Promise<Result<Job, AcceptWorkError>> {
  const parsed = acceptInput.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const id = await actingOn(client, jobId);
  if (!id.ok) {
    return id;
  }
  return steppedJob(
    await client
      .rpc("accept_work", {
        target_job: id.value,
        seen_revision: parsed.data.revision,
      })
      .select(jobColumns)
      .single(),
  );
}

export async function confirmPaymentWith(
  client: Client,
  jobId: unknown,
): Promise<Result<Job, ConfirmPaymentError>> {
  const id = await actingOn(client, jobId);
  if (!id.ok) {
    return id;
  }
  return steppedJob(
    await client
      .rpc("confirm_payment", { target_job: id.value })
      .select(jobColumns)
      .single(),
  );
}

export async function cancelJobWith(
  client: Client,
  jobId: unknown,
): Promise<Result<Job, CancelJobError>> {
  const id = await actingOn(client, jobId);
  if (!id.ok) {
    return id;
  }
  return steppedJob(
    await client
      .rpc("cancel_job", { target_job: id.value })
      .select(jobColumns)
      .single(),
  );
}

function foundJob(response: Reply): Result<Job | null, Unavailable> {
  const parsed = jobRow.nullable().safeParse(response.data);
  return response.error || !parsed.success
    ? fail({ code: "unavailable" })
    : succeed(parsed.data && toJob(parsed.data));
}

export async function getJobWith(
  client: Client,
  jobId: unknown,
  findUser?: FindUserId,
): Promise<Result<Job, GetJobError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const id = jobIdInput.safeParse(jobId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const found = foundJob(
    await client.from("jobs").select(jobColumns).eq("id", id.data).maybeSingle(),
  );
  if (!found.ok) {
    return found;
  }
  return found.value ? succeed(found.value) : fail({ code: "not-found" });
}

export async function getJobForProblemWith(
  client: Client,
  problemId: unknown,
  findUser?: FindUserId,
): Promise<Result<Job | null, GetJobError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const id = problemIdInput.safeParse(problemId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  return foundJob(
    await client
      .from("jobs")
      .select(jobColumns)
      .eq("problem_id", id.data)
      .neq("state", "cancelled")
      .maybeSingle(),
  );
}

export async function listOwnJobsWith(
  client: Client,
  role: Role,
  input: unknown,
  findUser?: FindUserId,
): Promise<Result<Page<Job>, ListJobsError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const parsed = jobPageInput.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const side = role === "business" ? "business_id" : "developer_id";
  const query = client
    .from("jobs")
    .select(jobColumns)
    .eq(side, own.value)
    .order("ordinal", { ascending: false })
    .limit(pageSize + 1);
  const { after } = parsed.data;
  const response = await (after === undefined
    ? query
    : query.lt("ordinal", after));
  const rows = z.array(jobRow).safeParse(response.data);
  return response.error || !rows.success
    ? fail({ code: "unavailable" })
    : succeed(toPage(rows.data, toJob));
}

export async function listCompletedJobsWith(
  client: Client,
  developerId: unknown,
  input: unknown,
  findUser?: FindUserId,
): Promise<Result<Page<CompletedJob>, ListCompletedJobsError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const parsed = jobPageInput.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const developer = accountIdInput.safeParse(developerId);
  if (!developer.success) {
    return fail({ code: "not-found" });
  }
  const query = client
    .from("completed_jobs")
    .select(completedColumns)
    .eq("developer_id", developer.data)
    .order("ordinal", { ascending: false })
    .limit(pageSize + 1);
  const { after } = parsed.data;
  const response = await (after === undefined
    ? query
    : query.lt("ordinal", after));
  const rows = z.array(completedRow).safeParse(response.data);
  return response.error || !rows.success
    ? fail({ code: "unavailable" })
    : succeed(toPage(rows.data, toCompletedJob));
}

export async function listCancelledJobsWith(
  client: Client,
  businessId: unknown,
  input: unknown,
  findUser?: FindUserId,
): Promise<Result<Page<CancelledJob>, ListCancelledJobsError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const parsed = jobPageInput.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const business = accountIdInput.safeParse(businessId);
  if (!business.success) {
    return fail({ code: "not-found" });
  }
  const query = client
    .from("cancelled_jobs")
    .select(cancelledColumns)
    .eq("business_id", business.data)
    .order("ordinal", { ascending: false })
    .limit(pageSize + 1);
  const { after } = parsed.data;
  const response = await (after === undefined
    ? query
    : query.lt("ordinal", after));
  const rows = z.array(cancelledRow).safeParse(response.data);
  return response.error || !rows.success
    ? fail({ code: "unavailable" })
    : succeed(toPage(rows.data, toCancelledJob));
}

export async function summarizeCancellationsWith(
  client: Client,
  problemId: unknown,
  businessId: unknown,
  findUser?: FindUserId,
): Promise<Result<CancellationSummary, SummarizeCancellationsError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const problem = problemIdInput.safeParse(problemId);
  const business = accountIdInput.safeParse(businessId);
  if (!problem.success || !business.success) {
    return fail({ code: "not-found" });
  }
  const [total, here, latest] = await Promise.all([
    client
      .from("cancelled_jobs")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.data),
    client
      .from("cancelled_jobs")
      .select("id", { count: "exact", head: true })
      .eq("problem_id", problem.data),
    client
      .from("jobs")
      .select("id, state")
      .eq("problem_id", problem.data)
      .eq("developer_id", own.value)
      .order("ordinal", { ascending: false })
      .limit(1),
  ]);
  const jobs = latestJob.safeParse(latest.data);
  if (
    total.error ||
    total.count === null ||
    here.error ||
    here.count === null ||
    latest.error ||
    !jobs.success
  ) {
    return fail({ code: "unavailable" });
  }
  const [job] = jobs.data;
  return succeed({
    count: total.count,
    onThisProblem: here.count > 0,
    ownCancelledJobId:
      job?.state === "cancelled" ? { kind: "job", value: job.id } : null,
  });
}
