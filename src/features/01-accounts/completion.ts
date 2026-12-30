import { z } from "zod";
import {
  fail,
  succeed,
  type InvalidInput,
  type Result,
  type Unavailable,
} from "../../shared";
import type { Client } from "../../shared/supabase/client";
import { hasRecentEmailProof } from "./proof";
import { rateLimitCodes } from "./rate-limits";
import { completeAccountInput } from "./schemas";

export type CompleteAccountField = keyof z.infer<typeof completeAccountInput>;

export type CompleteAccountError =
  | InvalidInput<CompleteAccountField>
  | { readonly code: "proof-required" }
  | { readonly code: "weak-password" }
  | { readonly code: "rate-limited" }
  | Unavailable;

const alreadyCompleted = "23505";
const notAllowed = "42501";

async function choosePassword(
  client: Client,
  password: string,
): Promise<Result<null, CompleteAccountError>> {
  const { error } = await client.auth.updateUser({ password });
  const code = error?.code ?? "";
  if (!error || code === "same_password") {
    return succeed(null);
  }
  if (code === "weak_password") {
    return fail({ code: "weak-password" });
  }
  if (code === "reauthentication_needed") {
    return fail({ code: "proof-required" });
  }
  return fail({
    code: rateLimitCodes.has(code) ? "rate-limited" : "unavailable",
  });
}

export async function completeAccountWith(
  client: Client,
  input: unknown,
): Promise<Result<null, CompleteAccountError>> {
  const parsed = completeAccountInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  if (!(await hasRecentEmailProof(client))) {
    return fail({ code: "proof-required" });
  }
  const { password, role, displayName } = parsed.data;
  const chosen = await choosePassword(client, password);
  if (!chosen.ok) {
    return chosen;
  }
  const { error } = await client.rpc("complete_account", {
    new_role: role,
    new_display_name: displayName,
    new_password: password,
    confirmed_adult: true,
  });
  if (!error || error.code === alreadyCompleted) {
    return succeed(null);
  }
  return fail({
    code: error.code === notAllowed ? "proof-required" : "unavailable",
  });
}
