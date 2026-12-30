"use server";

import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { CompletePasswordResetError, EmailRequestError } from "./auth";
import {
  completePasswordReset,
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
  | { readonly status: "failed"; readonly error: CompletePasswordResetError };

async function requestEmail(
  send: typeof requestPasswordReset,
  formData: FormData,
): Promise<EmailRequestState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await send({ email: formText(formData, "email") });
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
  return result.ok
    ? { status: "changed" }
    : { status: "failed", error: result.error };
}
