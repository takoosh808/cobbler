"use server";

import { refresh } from "next/cache";
import { formText, typedText, type Typed } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import {
  isSignedOut,
  redirectScriptlessPost,
} from "../../shared/supabase/server";
import type { RequestProfessorError } from "./professors";
import { requestProfessor } from "./server";

export type ProfessorFormState =
  | { readonly status: "idle" }
  | {
      readonly status: "failed";
      readonly error: RequestProfessorError;
      readonly typed?: Typed;
    };

export async function requestProfessorAction(
  _previous: ProfessorFormState,
  formData: FormData,
): Promise<ProfessorFormState> {
  const typed = typedText(formData, ["details"]);
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" }, typed };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" }, typed };
  }
  const result = await requestProfessor({
    details: formText(formData, "details"),
  });
  if (result.ok) {
    refresh();
    return { status: "idle" };
  }
  if (result.error.code === "already-requested") {
    refresh();
  }
  if (result.error.code === "unauthenticated") {
    await redirectScriptlessPost();
  }
  return { status: "failed", error: result.error, typed };
}
