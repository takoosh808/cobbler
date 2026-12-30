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
import {
  getOwnProfileWith,
  type GetProfileError,
  type Profile,
} from "../02-profiles/profiles";
import {
  emailInput,
  emailLinkInput,
  newPasswordInput,
  signInInput,
  signUpInput,
} from "./schemas";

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

function revealsAccount(code: string, message: string): boolean {
  return (
    code === "user_already_exists" ||
    code === "email_exists" ||
    (code === "over_email_send_rate_limit" &&
      message.startsWith("For security purposes"))
  );
}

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
    if (code === "weak_password") {
      return fail({ code: "weak-password" });
    }
    if (revealsAccount(code, error.message)) {
      return succeed({ status: "confirm-email" });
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

export async function currentAccountWith(
  client: Client,
  readOwnProfile: (
    client: Client,
  ) => Promise<Result<Profile, GetProfileError>> = getOwnProfileWith,
): Promise<Result<Account | null, Unavailable>> {
  const profile = await readOwnProfile(client);
  if (profile.ok) {
    return succeed({
      id: profile.value.accountId,
      role: profile.value.role,
      confirmedAdult: true,
    });
  }
  return profile.error.code === "unavailable"
    ? fail({ code: "unavailable" })
    : succeed(null);
}

export type EmailField = keyof z.infer<typeof emailInput>;

export type EmailRequestError =
  | InvalidInput<EmailField>
  | { readonly code: "rate-limited" }
  | Unavailable;

export const emailRequestFloorMs = 1000;

async function sendWithoutDisclosure(
  input: unknown,
  send: (email: string) => Promise<{
    readonly error: {
      readonly code?: string | undefined;
      readonly status?: number | undefined;
    } | null;
  }>,
): Promise<Result<null, EmailRequestError>> {
  const parsed = emailInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const floor = new Promise((resolve) => {
    setTimeout(resolve, emailRequestFloorMs);
  });
  const [{ error }] = await Promise.all([send(parsed.data.email), floor]);
  if (error?.code === "over_request_rate_limit") {
    return fail({ code: "rate-limited" });
  }
  return error && !error.status
    ? fail({ code: "unavailable" })
    : succeed(null);
}

export async function requestPasswordResetWith(
  client: Client,
  input: unknown,
): Promise<Result<null, EmailRequestError>> {
  return sendWithoutDisclosure(input, (email) =>
    client.auth.resetPasswordForEmail(email),
  );
}

export async function resendConfirmationWith(
  client: Client,
  input: unknown,
): Promise<Result<null, EmailRequestError>> {
  return sendWithoutDisclosure(input, (email) =>
    client.auth.resend({ type: "signup", email }),
  );
}

export interface EmailLinkOutcome {
  readonly type: "email" | "recovery";
}

export type EmailLinkError =
  | { readonly code: "invalid-link" }
  | { readonly code: "rate-limited" }
  | Unavailable;

export async function confirmEmailLinkWith(
  client: Client,
  input: unknown,
): Promise<Result<EmailLinkOutcome, EmailLinkError>> {
  const parsed = emailLinkInput.safeParse(input);
  if (!parsed.success) {
    return fail({ code: "invalid-link" });
  }
  const { token_hash, type } = parsed.data;
  const { error } = await client.auth.verifyOtp({ token_hash, type });
  if (!error) {
    return succeed({ type });
  }
  if (rateLimitCodes.has(error.code ?? "")) {
    return fail({ code: "rate-limited" });
  }
  const status = error.status ?? 0;
  return fail({
    code: status >= 400 && status < 500 ? "invalid-link" : "unavailable",
  });
}

export type NewPasswordField = keyof z.infer<typeof newPasswordInput>;

export type CompletePasswordResetError =
  | InvalidInput<NewPasswordField>
  | { readonly code: "recovery-required" }
  | { readonly code: "same-password" }
  | { readonly code: "weak-password" }
  | { readonly code: "rate-limited" }
  | Unavailable;

const recoveryWindowSeconds = 15 * 60;

const emailProof = z.object({
  method: z.enum(["otp", "recovery"]),
  timestamp: z.number(),
});

async function hasRecentEmailProof(client: Client): Promise<boolean> {
  const { data } = await client.auth.getClaims();
  const earliest = Date.now() / 1000 - recoveryWindowSeconds;
  return (data?.claims.amr ?? []).some((entry) => {
    const proof = emailProof.safeParse(entry);
    return proof.success && proof.data.timestamp >= earliest;
  });
}

export async function completePasswordResetWith(
  client: Client,
  input: unknown,
): Promise<Result<null, CompletePasswordResetError>> {
  const parsed = newPasswordInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  if (!(await hasRecentEmailProof(client))) {
    return fail({ code: "recovery-required" });
  }
  const { error } = await client.auth.updateUser(parsed.data);
  if (error) {
    const code = error.code ?? "";
    if (code === "same_password") {
      return fail({ code: "same-password" });
    }
    if (code === "weak_password") {
      return fail({ code: "weak-password" });
    }
    if (code === "reauthentication_needed") {
      return fail({ code: "recovery-required" });
    }
    return fail({
      code: rateLimitCodes.has(code) ? "rate-limited" : "unavailable",
    });
  }
  const others = await client.auth.signOut({ scope: "others" });
  return others.error ? fail({ code: "unavailable" }) : succeed(null);
}
