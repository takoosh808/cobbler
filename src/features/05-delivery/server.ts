import "server-only";
import type { Page, Result } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import {
  createSessionClient,
  requestClient,
  requestUserId,
} from "../../shared/supabase/server";
import {
  acceptWorkWith,
  confirmPaymentWith,
  getJobForProblemWith,
  getJobWith,
  listCompletedJobsWith,
  listOwnJobsWith,
  pickDeveloperWith,
  requestChangesWith,
  submitWorkWith,
  type AcceptWorkError,
  type ConfirmPaymentError,
  type GetJobError,
  type ListCompletedJobsError,
  type ListJobsError,
  type PickError,
  type RequestChangesError,
  type SubmitWorkError,
} from "./jobs";
import type { CompletedJob, Job } from "./rows";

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

export async function getJob(
  jobId: unknown,
): Promise<Result<Job, GetJobError>> {
  return withDeadline(
    getJobWith(await requestClient(), jobId, requestUserId),
  );
}

export async function getJobForProblem(
  problemId: unknown,
): Promise<Result<Job | null, GetJobError>> {
  return withDeadline(
    getJobForProblemWith(await requestClient(), problemId, requestUserId),
  );
}

export async function listOwnJobs(
  input: unknown,
): Promise<Result<Page<Job>, ListJobsError>> {
  return withDeadline(
    listOwnJobsWith(await requestClient(), input, requestUserId),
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
