import "server-only";
import { cache } from "react";
import type { Page, Result } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import {
  createSessionClient,
  requestClient,
  requestUserId,
} from "../../shared/supabase/server";
import type { Role } from "../01-accounts/auth";
import {
  acceptWorkWith,
  cancelJobWith,
  confirmPaymentWith,
  summarizeCancellationsWith,
  listCancelledJobsWith,
  getJobForProblemWith,
  getJobWith,
  listCompletedJobsWith,
  listOwnJobsWith,
  pickDeveloperWith,
  requestChangesWith,
  submitWorkWith,
  type AcceptWorkError,
  type CancelJobError,
  type ConfirmPaymentError,
  type CancellationSummary,
  type SummarizeCancellationsError,
  type ListCancelledJobsError,
  type GetJobError,
  type ListCompletedJobsError,
  type ListJobsError,
  type PickError,
  type RequestChangesError,
  type SubmitWorkError,
} from "./jobs";
import type { CancelledJob, CompletedJob, Job } from "./rows";

export async function pickDeveloper(
  problemId: unknown,
  developerId: unknown,
): Promise<Result<Job, PickError>> {
  return withDeadline(
    pickDeveloperWith(await createSessionClient(), problemId, developerId),
  );
}

export async function submitWork(
  jobId: unknown,
  input: unknown,
): Promise<Result<Job, SubmitWorkError>> {
  return withDeadline(
    submitWorkWith(await createSessionClient(), jobId, input),
  );
}

export async function requestChanges(
  jobId: unknown,
  input: unknown,
): Promise<Result<Job, RequestChangesError>> {
  return withDeadline(
    requestChangesWith(await createSessionClient(), jobId, input),
  );
}

export async function acceptWork(
  jobId: unknown,
  input: unknown,
): Promise<Result<Job, AcceptWorkError>> {
  return withDeadline(
    acceptWorkWith(await createSessionClient(), jobId, input),
  );
}

export async function confirmPayment(
  jobId: unknown,
): Promise<Result<Job, ConfirmPaymentError>> {
  return withDeadline(
    confirmPaymentWith(await createSessionClient(), jobId),
  );
}

export async function cancelJob(
  jobId: unknown,
): Promise<Result<Job, CancelJobError>> {
  return withDeadline(cancelJobWith(await createSessionClient(), jobId));
}

export async function getJob(
  jobId: unknown,
): Promise<Result<Job, GetJobError>> {
  return withDeadline(
    getJobWith(await requestClient(), jobId, requestUserId),
  );
}

export const getJobForProblem = cache(
  async (problemId: unknown): Promise<Result<Job | null, GetJobError>> =>
    withDeadline(
      getJobForProblemWith(await requestClient(), problemId, requestUserId),
    ),
);

export async function listOwnJobs(
  role: Role,
  input: unknown,
): Promise<Result<Page<Job>, ListJobsError>> {
  return withDeadline(
    listOwnJobsWith(await requestClient(), role, input, requestUserId),
  );
}

export async function listCompletedJobs(
  developerId: unknown,
  input: unknown,
): Promise<Result<Page<CompletedJob>, ListCompletedJobsError>> {
  return withDeadline(
    listCompletedJobsWith(await requestClient(), developerId, input, requestUserId),
  );
}

export async function listCancelledJobs(
  businessId: unknown,
  input: unknown,
): Promise<Result<Page<CancelledJob>, ListCancelledJobsError>> {
  return withDeadline(
    listCancelledJobsWith(await requestClient(), businessId, input, requestUserId),
  );
}

export async function summarizeCancellations(
  problemId: unknown,
  businessId: unknown,
): Promise<Result<CancellationSummary, SummarizeCancellationsError>> {
  return withDeadline(
    summarizeCancellationsWith(
      await requestClient(),
      problemId,
      businessId,
      requestUserId,
    ),
  );
}
