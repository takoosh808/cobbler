"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { formText, typedText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import {
  isSignedOut,
  redirectScriptlessPost,
} from "../../shared/supabase/server";
import { problemFieldNames, readProblemValues } from "../03-problems/form-values";
import type { ProblemFormState } from "../03-problems/actions";
import { createProblem } from "../03-problems/server";
import { pageOwner } from "../07-public-pages/server";
import type { AnswerError } from "./offers";
import { acceptOffer, refuseOffer } from "./server";

export type AnswerState =
  | { readonly status: "idle" }
  | { readonly status: "failed"; readonly error: AnswerError };

export async function sendJobAction(
  pageId: string,
  _previous: ProblemFormState,
  formData: FormData,
): Promise<ProblemFormState> {
  const typed = typedText(formData, problemFieldNames);
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" }, typed };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" }, typed };
  }
  const developer = await pageOwner(pageId);
  if (!developer) {
    return { status: "failed", error: { code: "not-found" }, typed };
  }
  const result = await createProblem(
    readProblemValues(formData),
    developer.value,
  );
  if (result.ok) {
    redirect(`/problems/${result.value.id.value}`);
  }
  if (result.error.code === "unauthenticated") {
    await redirectScriptlessPost();
  }
  return { status: "failed", error: result.error, typed };
}

export async function acceptOfferAction(
  _previous: AnswerState,
  formData: FormData,
): Promise<AnswerState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" } };
  }
  const result = await acceptOffer(formText(formData, "problemId"));
  if (result.ok) {
    redirect(`/jobs/${result.value.value}`);
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  if (result.error.code === "closed") {
    refresh();
  }
  return { status: "failed", error: result.error };
}

export async function refuseOfferAction(
  _previous: AnswerState,
  formData: FormData,
): Promise<AnswerState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" } };
  }
  const result = await refuseOffer(formText(formData, "problemId"));
  if (result.ok) {
    refresh();
    return { status: "idle" };
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  if (result.error.code === "closed") {
    refresh();
  }
  return { status: "failed", error: result.error };
}
