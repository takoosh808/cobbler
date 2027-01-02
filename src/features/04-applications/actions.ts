"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { ApplyError } from "./applications";
import { applyToProblem } from "./server";

export type ApplyState =
  | { readonly status: "idle" }
  | { readonly status: "failed"; readonly error: ApplyError };

export async function applyAction(
  _previous: ApplyState,
  formData: FormData,
): Promise<ApplyState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await applyToProblem(formText(formData, "problemId"), {
    message: formText(formData, "message"),
    termsVersion: formText(formData, "termsVersion"),
  });
  if (result.ok) {
    refresh();
    return { status: "idle" };
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  if (
    result.error.code === "problem-closed" ||
    result.error.code === "terms-changed"
  ) {
    refresh();
  }
  return { status: "failed", error: result.error };
}
