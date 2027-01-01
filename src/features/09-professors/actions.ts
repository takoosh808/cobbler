"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { RequestProfessorError } from "./professors";
import { requestProfessor } from "./server";

export type ProfessorFormState =
  | { readonly status: "idle" }
  | { readonly status: "failed"; readonly error: RequestProfessorError };

export async function requestProfessorAction(
  _previous: ProfessorFormState,
  formData: FormData,
): Promise<ProfessorFormState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await requestProfessor({
    details: formText(formData, "details"),
  });
  if (result.ok) {
    refresh();
    return { status: "idle" };
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  if (result.error.code === "already-requested") {
    refresh();
  }
  return { status: "failed", error: result.error };
}
