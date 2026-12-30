import "server-only";
import type { Page, Result } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import {
  createSessionClient,
  requestClient,
  requestUserId,
} from "../../shared/supabase/server";
import { getProblem } from "../03-problems/server";
import {
  applyToProblemWith,
  getOwnApplicationWith,
  listApplicantsWith,
  listOwnApplicationsWith,
  type Applicant,
  type Application,
  type ApplyError,
  type GetOwnApplicationError,
  type ListApplicantsError,
  type ListOwnApplicationsError,
  type OwnApplication,
} from "./applications";

export async function applyToProblem(
  problemId: unknown,
  input: unknown,
): Promise<Result<Application, ApplyError>> {
  return withDeadline(
    applyToProblemWith(await createSessionClient(), problemId, input),
  );
}

export async function getOwnApplication(
  problemId: unknown,
): Promise<Result<Application | null, GetOwnApplicationError>> {
  return withDeadline(
    getOwnApplicationWith(await requestClient(), problemId, requestUserId),
  );
}

export async function listOwnApplications(
  input: unknown,
): Promise<Result<Page<OwnApplication>, ListOwnApplicationsError>> {
  return withDeadline(
    listOwnApplicationsWith(await requestClient(), input, requestUserId),
  );
}

export async function listApplicants(
  problemId: unknown,
  input: unknown,
): Promise<Result<Page<Applicant>, ListApplicantsError>> {
  return withDeadline(
    listApplicantsWith(
      await requestClient(),
      problemId,
      input,
      requestUserId,
      () => getProblem(problemId),
    ),
  );
}
