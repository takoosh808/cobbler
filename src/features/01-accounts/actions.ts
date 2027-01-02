"use server";

import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { SignInError, SignUpError } from "./auth";
import { captchaField } from "./captcha";
import type { CompleteAccountError } from "./completion";
import { emailLinkDestinations } from "./destinations";
import {
  completeAccount,
  saveTrade,
  signIn,
  signOut,
  signUp,
} from "./server";

export type SignUpState =
  | { readonly status: "idle" }
  | { readonly status: "confirm-email"; readonly email: string }
  | { readonly status: "failed"; readonly error: SignUpError };

export type CompleteAccountState =
  | { readonly status: "idle" }
  | {
      readonly status: "failed";
      readonly error: Exclude<
        CompleteAccountError,
        { readonly code: "session-ended" }
      >;
    };

export type SignInState =
  | { readonly status: "idle" }
  | { readonly status: "failed"; readonly error: SignInError };

export interface SignOutState {
  readonly status: "idle" | "failed";
}

export async function signUpAction(
  _previous: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const email = formText(formData, "email");
  const result = await signUp({
    email,
    confirmedAdult: formData.get("confirmedAdult"),
    captchaToken: formText(formData, captchaField),
  });
  return result.ok
    ? { status: "confirm-email", email }
    : { status: "failed", error: result.error };
}

export async function completeAccountAction(
  _previous: CompleteAccountState,
  formData: FormData,
): Promise<CompleteAccountState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await completeAccount({
    password: formText(formData, "password"),
    role: formText(formData, "role"),
    displayName: formText(formData, "displayName"),
    confirmedAdult: formData.get("confirmedAdult"),
  });
  if (result.ok) {
    await saveTrade(formText(formData, `${formText(formData, "role")}Trade`));
    redirect("/profile");
  }
  if (result.error.code === "session-ended") {
    redirect(emailLinkDestinations.sessionEnded);
  }
  return { status: "failed", error: result.error };
}

export async function signInAction(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await signIn({
    email: formText(formData, "email"),
    password: formText(formData, "password"),
    captchaToken: formText(formData, captchaField),
  });
  if (!result.ok) {
    return { status: "failed", error: result.error };
  }
  redirect("/profile");
}

export async function signOutAction(): Promise<SignOutState> {
  if (!readSupabaseConfig()) {
    return { status: "failed" };
  }
  const result = await signOut();
  if (!result.ok) {
    return { status: "failed" };
  }
  redirect("/");
}
