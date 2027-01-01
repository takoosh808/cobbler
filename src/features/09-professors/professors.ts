import { z } from "zod";
import {
  fail,
  succeed,
  type Forbidden,
  type InvalidInput,
  type Result,
  type Unauthenticated,
  type Unavailable,
} from "../../shared";
import type { Client } from "../../shared/supabase/client";
import { signedInId } from "../../shared/supabase/signed-in";
import type { FindUserId } from "../../shared/supabase/user";
import { professorInput } from "./schemas";

export type ProfessorStatus = "none" | "waiting" | "approved";

export type ProfessorField = keyof z.infer<typeof professorInput>;

export type GetProfessorStatusError = Unauthenticated | Unavailable;

export type RequestProfessorError =
  | InvalidInput<ProfessorField>
  | Unauthenticated
  | Forbidden
  | { readonly code: "already-requested" }
  | Unavailable;

const statusRow = z.object({ approved_at: z.string().nullable() }).nullable();

export async function getProfessorStatusWith(
  client: Client,
  findUser?: FindUserId,
): Promise<Result<ProfessorStatus, GetProfessorStatusError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const response = await client
    .from("professors")
    .select("approved_at")
    .eq("account_id", own.value)
    .maybeSingle();
  const row = statusRow.safeParse(response.data);
  if (response.error || !row.success) {
    return fail({ code: "unavailable" });
  }
  if (row.data === null) {
    return succeed("none");
  }
  return succeed(row.data.approved_at === null ? "waiting" : "approved");
}

export async function requestProfessorWith(
  client: Client,
  input: unknown,
): Promise<Result<null, RequestProfessorError>> {
  const parsed = professorInput.safeParse(input);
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
  const { error } = await client.from("professors").insert(parsed.data);
  if (error?.code === "42501") {
    return fail({ code: "forbidden" });
  }
  if (error?.code === "23505") {
    return fail({ code: "already-requested" });
  }
  return error ? fail({ code: "unavailable" }) : succeed(null);
}
