import { z } from "zod";
import {
  fail,
  succeed,
  type Id,
  type InvalidInput,
  type Result,
  type Unavailable,
} from "../../shared";
import type { Database } from "../../shared/database.types";
import type { Client } from "../../shared/supabase/client";
import { roles, signInInput, signUpInput } from "./schemas";

export type Role = Database["public"]["Enums"]["account_role"];

export interface Account {
  readonly id: Id<"account">;
  readonly role: Role;
  readonly confirmedAdult: true;
}

export type SignUpField = keyof z.infer<typeof signUpInput>;
export type SignInField = keyof z.infer<typeof signInInput>;

export interface SignUpOutcome {
  readonly status: "signed-in" | "confirm-email";
}

export type SignUpError =
  | InvalidInput<SignUpField>
  | { readonly code: "email-taken" }
  | { readonly code: "weak-password" }
  | { readonly code: "rate-limited" }
  | Unavailable;

export type SignInError =
  | InvalidInput<SignInField>
  | { readonly code: "invalid-credentials" }
  | { readonly code: "email-not-confirmed" }
  | { readonly code: "rate-limited" }
  | Unavailable;

const rateLimitCodes: ReadonlySet<string> = new Set([
  "over_request_rate_limit",
  "over_email_send_rate_limit",
]);

export async function signUpWith(
  client: Client,
  input: unknown,
): Promise<Result<SignUpOutcome, SignUpError>> {
  const parsed = signUpInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const { email, password, role, displayName } = parsed.data;
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { role, display_name: displayName, confirmed_adult: true },
    },
  });
  if (error) {
    const code = error.code ?? "";
    if (code === "user_already_exists" || code === "email_exists") {
      return fail({ code: "email-taken" });
    }
    if (code === "weak_password") {
      return fail({ code: "weak-password" });
    }
    return fail({
      code: rateLimitCodes.has(code) ? "rate-limited" : "unavailable",
    });
  }
  return succeed({ status: data.session ? "signed-in" : "confirm-email" });
}

export async function signInWith(
  client: Client,
  input: unknown,
): Promise<Result<null, SignInError>> {
  const parsed = signInInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const { error } = await client.auth.signInWithPassword(parsed.data);
  if (error) {
    const code = error.code ?? "";
    if (code === "invalid_credentials") {
      return fail({ code: "invalid-credentials" });
    }
    if (code === "email_not_confirmed") {
      return fail({ code: "email-not-confirmed" });
    }
    return fail({
      code: rateLimitCodes.has(code) ? "rate-limited" : "unavailable",
    });
  }
  return succeed(null);
}

export async function signOutWith(
  client: Client,
): Promise<Result<null, Unavailable>> {
  const { error } = await client.auth.signOut({ scope: "local" });
  return error ? fail({ code: "unavailable" }) : succeed(null);
}

const accountRow = z.object({ id: z.uuid(), role: z.enum(roles) });

export async function currentAccountWith(
  client: Client,
): Promise<Result<Account | null, Unavailable>> {
  const user = await client.auth.getUser();
  if (user.error) {
    const status = user.error.status ?? 0;
    return user.error.name === "AuthSessionMissingError" ||
      (status >= 400 && status < 500)
      ? succeed(null)
      : fail({ code: "unavailable" });
  }
  const { data, error } = await client
    .from("profiles")
    .select("id, role")
    .eq("id", user.data.user.id)
    .maybeSingle();
  const row = accountRow.nullable().safeParse(data);
  if (error || !row.success) {
    return fail({ code: "unavailable" });
  }
  return succeed(
    row.data && {
      id: { kind: "account", value: row.data.id },
      role: row.data.role,
      confirmedAdult: true,
    },
  );
}
