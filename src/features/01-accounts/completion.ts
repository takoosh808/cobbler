import { z } from "zod";
import {
  fail,
  succeed,
  type InvalidInput,
  type Result,
  type Unavailable,
} from "../../shared";
import type { Client } from "../../shared/supabase/client";
import { setPasswordWith } from "./password";
import { missingProof } from "./proof";
import { completeAccountInput } from "./schemas";

export type CompleteAccountField = keyof z.infer<typeof completeAccountInput>;

export type CompleteAccountError =
  | InvalidInput<CompleteAccountField>
  | { readonly code: "proof-required" }
  | { readonly code: "session-ended" }
  | { readonly code: "weak-password" }
  | { readonly code: "rejected-password" }
  | { readonly code: "rate-limited" }
  | Unavailable;

const alreadyCompleted = "23505";
const notAllowed = "42501";

async function choosePassword(
  client: Client,
  password: string,
): Promise<Result<null, CompleteAccountError>> {
  const chosen = await setPasswordWith(client, password);
  if (chosen.ok || chosen.error.code === "same-password") {
    return succeed(null);
  }
  return chosen.error.code === "reauthentication-needed"
    ? fail({ code: "proof-required" })
    : fail({ code: chosen.error.code });
}

async function attempt(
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
  const missing = await missingProof(client);
  if (missing) {
    return fail({
      code: missing === "no-proof" ? "proof-required" : "session-ended",
    });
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

export async function completeAccountWith(
  client: Client,
  input: unknown,
): Promise<Result<null, CompleteAccountError>> {
  const result = await attempt(client, input);
  if (!result.ok && result.error.code === "session-ended") {
    await client.auth.signOut({ scope: "local" });
  }
  return result;
}
