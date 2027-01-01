import { z } from "zod";
import {
  fail,
  succeed,
  type Forbidden,
  type InvalidInput,
  type NotFound,
  type RateLimited,
  type Result,
  type Unauthenticated,
  type Unavailable,
} from "../../shared";
import type { Database } from "../../shared/database.types";
import type { Client } from "../../shared/supabase/client";
import { signedInId } from "../../shared/supabase/signed-in";
import { reportInput, reportTargetInput } from "./schemas";

export type ReportReason = Database["public"]["Enums"]["report_reason"];
export type ReportTargetKind = z.infer<typeof reportTargetInput>["kind"];
export type ReportField = keyof z.infer<typeof reportInput>;

export interface AlreadyReported {
  readonly code: "already-reported";
}

export type ReportError =
  | InvalidInput<ReportField>
  | Unauthenticated
  | Forbidden
  | NotFound
  | AlreadyReported
  | RateLimited
  | Unavailable;

const refusals = {
  "42501": "forbidden",
  "23503": "not-found",
  "23505": "already-reported",
  PT429: "rate-limited",
} as const;

const refusal = z.enum(["42501", "23503", "23505", "PT429"]);

export async function reportWith(
  client: Client,
  kind: unknown,
  targetId: unknown,
  input: unknown,
): Promise<Result<null, ReportError>> {
  const parsed = reportInput.safeParse(input);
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
  const target = reportTargetInput.safeParse({ kind, id: targetId });
  if (!target.success) {
    return fail({ code: "not-found" });
  }
  const { error } = await client.from("reports").insert({
    ...parsed.data,
    ...{
      problem: { problem_id: target.data.id },
      account: { account_id: target.data.id },
      image: { image_id: target.data.id },
    }[target.data.kind],
  });
  if (!error) {
    return succeed(null);
  }
  const refused = refusal.safeParse(error.code);
  return fail({
    code: refused.success ? refusals[refused.data] : "unavailable",
  });
}
