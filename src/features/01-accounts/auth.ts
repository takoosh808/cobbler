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
import { captchaInput } from "./captcha";
import {
  getOwnProfileWith,
  type GetProfileError,
  type Profile,
} from "../02-profiles/profiles";
import { setPasswordWith } from "./password";
import { missingProof } from "./proof";
import { rateLimitCodes } from "./rate-limits";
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

export type CurrentAccount =
  | { readonly state: "visitor" }
  | { readonly state: "unfinished" }
  | { readonly state: "member"; readonly account: Account };

export type SignUpField = keyof z.infer<typeof signUpInput>;
export type SignInField = keyof z.infer<typeof signInInput>;

export interface CaptchaFailed {
  readonly code: "captcha-failed";
}

export type SignUpError =
  | InvalidInput<SignUpField>
  | CaptchaFailed
  | { readonly code: "rate-limited" }
  | Unavailable;

export type SignInError =
  | InvalidInput<SignInField>
  | { readonly code: "invalid-credentials" }
  | CaptchaFailed
  | { readonly code: "rate-limited" }
  | Unavailable;

export const emailRequestFloorMs = 1000;

async function withFloor<Value>(operation: Promise<Value>): Promise<Value> {
  const floor = new Promise((resolve) => {
    setTimeout(resolve, emailRequestFloorMs);
  });
  const [value] = await Promise.all([operation, floor]);
  return value;
}

const captchaRefusal = "captcha_failed";

function captchaTokenOf(input: unknown): string | null {
  return captchaInput.safeParse(input).data?.captchaToken ?? null;
}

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
): Promise<Result<null, SignUpError>> {
  const parsed = signUpInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const captchaToken = captchaTokenOf(input);
  if (captchaToken === null) {
    return fail({ code: "captcha-failed" });
  }
  const { error } = await withFloor(
    client.auth.signUp({
      email: parsed.data.email,
      password: crypto.randomUUID(),
      options: { captchaToken },
    }),
  );
  if (!error) {
    return succeed(null);
  }
  const code = error.code ?? "";
  if (code === captchaRefusal) {
    return fail({ code: "captcha-failed" });
  }
  if (revealsAccount(code, error.message)) {
    return succeed(null);
  }
  if (code === "validation_failed" || code === "email_address_invalid") {
    return fail({
      code: "invalid-input",
      fields: { email: ["Enter a valid email address."] },
    });
  }
  return fail({
    code: rateLimitCodes.has(code) ? "rate-limited" : "unavailable",
  });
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
  const captchaToken = captchaTokenOf(input);
  if (captchaToken === null) {
    return fail({ code: "captcha-failed" });
  }
  const { error } = await client.auth.signInWithPassword({
    ...parsed.data,
    options: { captchaToken },
  });
  if (error) {
    const code = error.code ?? "";
    if (code === captchaRefusal) {
      return fail({ code: "captcha-failed" });
    }
    if (code === "invalid_credentials") {
      return fail({ code: "invalid-credentials" });
    }
    if (code === "email_not_confirmed") {
      return fail({ code: "invalid-credentials" });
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
): Promise<Result<CurrentAccount, Unavailable>> {
  const profile = await readOwnProfile(client);
  if (profile.ok) {
    return succeed({
      state: "member",
      account: {
        id: profile.value.accountId,
        role: profile.value.role,
        confirmedAdult: true,
      },
    });
  }
  if (profile.error.code === "unavailable") {
    return fail({ code: "unavailable" });
  }
  return succeed({
    state: profile.error.code === "not-found" ? "unfinished" : "visitor",
  });
}

export type EmailField = keyof z.infer<typeof emailInput>;

export type EmailRequestError =
  | InvalidInput<EmailField>
  | CaptchaFailed
  | { readonly code: "rate-limited" }
  | Unavailable;

async function sendWithoutDisclosure(
  input: unknown,
  send: (
    email: string,
    captchaToken: string,
  ) => Promise<{
    readonly error: {
      readonly message: string;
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
  const captchaToken = captchaTokenOf(input);
  if (captchaToken === null) {
    return fail({ code: "captcha-failed" });
  }
  const { error } = await withFloor(send(parsed.data.email, captchaToken));
  if (error?.code === "over_request_rate_limit") {
    return fail({ code: "rate-limited" });
  }
  if (error?.code === captchaRefusal) {
    return fail({ code: "captcha-failed" });
  }
  return error && (!error.status || error.message.startsWith("captcha"))
    ? fail({ code: "unavailable" })
    : succeed(null);
}

export async function requestPasswordResetWith(
  client: Client,
  input: unknown,
): Promise<Result<null, EmailRequestError>> {
  return sendWithoutDisclosure(input, (email, captchaToken) =>
    client.auth.resetPasswordForEmail(email, { captchaToken }),
  );
}

export async function resendConfirmationWith(
  client: Client,
  input: unknown,
): Promise<Result<null, EmailRequestError>> {
  return sendWithoutDisclosure(input, (email, captchaToken) =>
    client.auth.resend({ type: "signup", email, options: { captchaToken } }),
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
  | { readonly code: "session-ended" }
  | { readonly code: "same-password" }
  | { readonly code: "weak-password" }
  | { readonly code: "rejected-password" }
  | { readonly code: "rate-limited" }
  | Unavailable;

async function changePassword(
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
  const missing = await missingProof(client);
  if (missing) {
    return fail({
      code: missing === "no-proof" ? "recovery-required" : "session-ended",
    });
  }
  const changed = await setPasswordWith(client, parsed.data.password);
  if (changed.ok) {
    return changed;
  }
  return changed.error.code === "reauthentication-needed"
    ? fail({ code: "recovery-required" })
    : fail({ code: changed.error.code });
}

export async function completePasswordResetWith(
  client: Client,
  input: unknown,
): Promise<Result<null, CompletePasswordResetError>> {
  const result = await changePassword(client, input);
  if (!result.ok && result.error.code === "session-ended") {
    await client.auth.signOut({ scope: "local" });
  }
  return result;
}
