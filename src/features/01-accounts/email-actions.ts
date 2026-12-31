"use server";

import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { CompletePasswordResetError, EmailRequestError } from "./auth";
import { captchaField } from "./captcha";
import { emailLinkDestinations } from "./destinations";
import {
  completePasswordReset,
  confirmEmailLink,
  requestPasswordReset,
  resendConfirmation,
} from "./server";

export type EmailRequestState =
  | { readonly status: "idle" }
  | { readonly status: "sent" }
  | { readonly status: "failed"; readonly error: EmailRequestError };

export type NewPasswordState =
  | { readonly status: "idle" }
  | { readonly status: "changed" }
  | {
      readonly status: "failed";
      readonly error: Exclude<
        CompletePasswordResetError,
        { readonly code: "session-ended" }
      >;
    };

export type ConfirmLinkState =
  | { readonly status: "idle" }
  | {
      readonly status: "failed";
      readonly error: "rate-limited" | "unavailable";
    };

export async function confirmEmailLinkAction(
  _previous: ConfirmLinkState,
  formData: FormData,
): Promise<ConfirmLinkState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: "unavailable" };
  }
  const result = await confirmEmailLink({
    token_hash: formText(formData, "token_hash"),
    type: formText(formData, "type"),
  });
  if (result.ok) {
    redirect(emailLinkDestinations[result.value.type]);
  }
  if (result.error.code === "invalid-link") {
    redirect(emailLinkDestinations.failed);
  }
  return { status: "failed", error: result.error.code };
}

async function requestEmail(
  send: typeof requestPasswordReset,
  formData: FormData,
): Promise<EmailRequestState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await send({
    email: formText(formData, "email"),
    captchaToken: formText(formData, captchaField),
  });
  return result.ok
    ? { status: "sent" }
    : { status: "failed", error: result.error };
}

export async function requestPasswordResetAction(
  _previous: EmailRequestState,
  formData: FormData,
): Promise<EmailRequestState> {
  return requestEmail(requestPasswordReset, formData);
}

export async function resendConfirmationAction(
  _previous: EmailRequestState,
  formData: FormData,
): Promise<EmailRequestState> {
  return requestEmail(resendConfirmation, formData);
}

export async function completePasswordResetAction(
  _previous: NewPasswordState,
  formData: FormData,
): Promise<NewPasswordState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await completePasswordReset({
    password: formText(formData, "password"),
  });
  if (result.ok) {
    return { status: "changed" };
  }
  if (result.error.code === "session-ended") {
    redirect(emailLinkDestinations.sessionEnded);
  }
  return { status: "failed", error: result.error };
}
