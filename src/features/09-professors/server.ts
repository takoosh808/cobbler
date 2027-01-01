import "server-only";
import type { Result } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import {
  createSessionClient,
  requestClient,
  requestUserId,
} from "../../shared/supabase/server";
import {
  getProfessorStatusWith,
  requestProfessorWith,
  type GetProfessorStatusError,
  type ProfessorStatus,
  type RequestProfessorError,
} from "./professors";

export async function getProfessorStatus(): Promise<
  Result<ProfessorStatus, GetProfessorStatusError>
> {
  return withDeadline(
    getProfessorStatusWith(await requestClient(), requestUserId),
  );
}

export async function requestProfessor(
  input: unknown,
): Promise<Result<null, RequestProfessorError>> {
  return withDeadline(
    requestProfessorWith(await createSessionClient(), input),
  );
}
