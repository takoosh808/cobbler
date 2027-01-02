"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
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
    };

export type CloseProblemState =
  | { readonly status: "idle" }
  | { readonly status: "failed"; readonly error: CloseProblemError };

function ticketValues(formData: FormData) {
  return {
    type: formText(formData, "type"),
    priority: formText(formData, "priority"),
    expectedResult: formText(formData, "expectedResult"),
    stepsToReproduce: formText(formData, "stepsToReproduce"),
    technology: formText(formData, "technology"),
    link: formText(formData, "link"),
  };
}

function problemValues(formData: FormData) {
  return {
    title: formText(formData, "title"),
    description: formText(formData, "description"),
    doneWhen: formText(formData, "doneWhen"),
    rewardUsd: formData.has("unpaid")
      ? null
      : formText(formData, "rewardUsd"),
    category: formText(formData, "category"),
    ...(formData.has("type") && ticketValues(formData)),
  };
}

export async function saveProblemAction(
  _previous: ProblemFormState,
  formData: FormData,
): Promise<ProblemFormState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const values = problemValues(formData);
  const problemId = formData.has("problemId")
    ? formText(formData, "problemId")
    : null;
  const result =
    problemId === null
      ? await createProblem(values)
      : await updateProblem(problemId, values);
  if (result.ok) {
    redirect(`/problems/${result.value.id.value}`);
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  if (result.error.code === "problem-closed") {
    refresh();
  }
  return { status: "failed", error: result.error };
}

export async function closeProblemAction(
  _previous: CloseProblemState,
  formData: FormData,
): Promise<CloseProblemState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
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
