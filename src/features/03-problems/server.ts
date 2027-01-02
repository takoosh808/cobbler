import "server-only";
import { cache } from "react";
import type { Page, Result } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import {
  createSessionClient,
  requestClient,
  requestUserId,
} from "../../shared/supabase/server";
import {
  browseProblemsWith,
  closeProblemWith,
  createProblemWith,
  getProblemWith,
  hasWaitingProblemsWith,
  listOwnProblemsWith,
  listSentProblemsWith,
  updateProblemWith,
  type BrowseProblemsError,
  type CloseProblemError,
  type CreateProblemError,
  type GetProblemError,
  type ListOwnProblemsError,
  type Problem,
  type ProblemSummary,
  type UpdateProblemError,
} from "./problems";

export const getProblem = cache(
  async (problemId: unknown): Promise<Result<Problem, GetProblemError>> =>
    withDeadline(
      getProblemWith(await requestClient(), problemId, requestUserId),
    ),
);

export async function browseProblems(
  input: unknown,
): Promise<Result<Page<ProblemSummary>, BrowseProblemsError>> {
  return withDeadline(
    browseProblemsWith(await requestClient(), input, requestUserId),
  );
}

export async function listOwnProblems(
  input: unknown,
): Promise<Result<Page<ProblemSummary>, ListOwnProblemsError>> {
  return withDeadline(
    listOwnProblemsWith(await requestClient(), input, requestUserId),
  );
}

export async function listSentProblems(
  input: unknown,
): Promise<Result<Page<ProblemSummary>, ListOwnProblemsError>> {
  return withDeadline(
    listSentProblemsWith(await requestClient(), input, requestUserId),
  );
}

export async function hasWaitingProblems() {
  return withDeadline(
    hasWaitingProblemsWith(await requestClient(), requestUserId),
  );
}

export async function createProblem(
  input: unknown,
  sentTo?: string,
): Promise<Result<Problem, CreateProblemError>> {
  return withDeadline(
    createProblemWith(await createSessionClient(), input, sentTo),
  );
}

export async function updateProblem(
  problemId: unknown,
  seenAt: unknown,
  input: unknown,
): Promise<Result<Problem, UpdateProblemError>> {
  return withDeadline(
    updateProblemWith(await createSessionClient(), problemId, seenAt, input),
  );
}

export async function closeProblem(
  problemId: unknown,
): Promise<Result<Problem, CloseProblemError>> {
  return withDeadline(
    closeProblemWith(await createSessionClient(), problemId),
  );
}
