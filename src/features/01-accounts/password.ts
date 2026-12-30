import { fail, succeed, type Result, type Unavailable } from "../../shared";
import type { Client } from "../../shared/supabase/client";
import { rateLimitCodes } from "./rate-limits";

export type SetPasswordError =
  | { readonly code: "session-ended" }
  | { readonly code: "reauthentication-needed" }
  | { readonly code: "same-password" }
  | { readonly code: "weak-password" }
  | { readonly code: "rejected-password" }
  | { readonly code: "rate-limited" }
  | Unavailable;

const sessionEndedCodes: ReadonlySet<string> = new Set([
  "session_not_found",
  "session_expired",
  "refresh_token_not_found",
  "refresh_token_already_used",
  "user_not_found",
  "bad_jwt",
]);

export function passwordFailure(error: {
  readonly name: string;
  readonly code?: string | undefined;
  readonly status?: number | undefined;
}): SetPasswordError {
  const code = error.code ?? "";
  if (error.name === "AuthSessionMissingError" || sessionEndedCodes.has(code)) {
    return { code: "session-ended" };
  }
  if (code === "reauthentication_needed") {
    return { code: "reauthentication-needed" };
  }
  if (code === "same_password") {
    return { code: "same-password" };
  }
  if (code === "weak_password") {
    return { code: "weak-password" };
  }
  if (rateLimitCodes.has(code)) {
    return { code: "rate-limited" };
  }
  const refused = error.status === 400 || error.status === 422;
  return { code: refused ? "rejected-password" : "unavailable" };
}

export async function setPasswordWith(
  client: Client,
  password: string,
): Promise<Result<null, SetPasswordError>> {
  const { error } = await client.auth.updateUser({ password });
  return error ? fail(passwordFailure(error)) : succeed(null);
}
