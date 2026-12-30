"use server";

import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { SignInError, SignUpError } from "./auth";
import { signIn, signOut, signUp } from "./server";

export type SignUpState =
  | { readonly status: "idle" }
  | { readonly status: "confirm-email"; readonly email: string }
  | { readonly status: "failed"; readonly error: SignUpError };

export type SignInState =
  | { readonly status: "idle" }
  | {
      readonly status: "failed";
      readonly error: SignInError;
      readonly email: string;
    };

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
  const result = await signUp({
    email: formText(formData, "email"),
    password: formText(formData, "password"),
    role: formText(formData, "role"),
    displayName: formText(formData, "displayName"),
    confirmedAdult: formData.get("confirmedAdult"),
  });
  if (!result.ok) {
    return { status: "failed", error: result.error };
  }
  if (result.value.status === "confirm-email") {
    return { status: "confirm-email", email: formText(formData, "email") };
  }
  redirect("/profile");
}

export async function signInAction(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" }, email: "" };
  }
  const email = formText(formData, "email");
  const result = await signIn({
    email,
    password: formText(formData, "password"),
  });
  if (!result.ok) {
    return { status: "failed", error: result.error, email };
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
