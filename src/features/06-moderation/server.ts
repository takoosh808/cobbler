import "server-only";
import type { Result } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import { createSessionClient } from "../../shared/supabase/server";
import { reportWith, type ReportError } from "./reports";

export async function report(
  kind: unknown,
  targetId: unknown,
  input: unknown,
): Promise<Result<null, ReportError>> {
  return withDeadline(
    reportWith(await createSessionClient(), kind, targetId, input),
  );
}
