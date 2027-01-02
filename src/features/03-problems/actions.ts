"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { formText, typedText, type Typed } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import {
  isSignedOut,
  redirectScriptlessPost,
} from "../../shared/supabase/server";
import { problemFieldNames, readProblemValues } from "./form-values";
import type {
  CloseProblemError,
  CreateProblemError,
  UpdateProblemError,
} from "./problems";
import { closeProblem, createProblem, updateProblem } from "./server";

export type ProblemFormState =
  | { readonly status: "idle" }
  | {
      readonly status: "failed";
      readonly error: CreateProblemError | UpdateProblemError;
      readonly typed?: Typed;
    };

export type CloseProblemState =
  | { readonly status: "idle" }
  | { readonly status: "failed"; readonly error: CloseProblemError };

export async function saveProblemAction(
  _previous: ProblemFormState,
  formData: FormData,
): Promise<ProblemFormState> {
  const typed = typedText(formData, [...problemFieldNames, "seenAt"]);
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" }, typed };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" }, typed };
  }
  const values = readProblemValues(formData);
  const problemId = formData.has("problemId")
    ? formText(formData, "problemId")
    : null;
  const result =
    problemId === null
      ? await createProblem(values)
      : await updateProblem(problemId, formText(formData, "seenAt"), values);
  if (result.ok) {
    redirect(`/problems/${result.value.id.value}`);
  }
  if (result.error.code === "problem-closed") {
    refresh();
  }
  if (result.error.code === "unauthenticated") {
    await redirectScriptlessPost();
  }
  return { status: "failed", error: result.error, typed };
}

export async function closeProblemAction(
  _previous: CloseProblemState,
  formData: FormData,
): Promise<CloseProblemState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" } };
  }
  const result = await closeProblem(formText(formData, "problemId"));
  if (result.ok) {
    refresh();
    return { status: "idle" };
  }
  if (result.error.code === "problem-closed") {
    refresh();
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  return { status: "failed", error: result.error };
}
