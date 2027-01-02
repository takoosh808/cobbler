"use server";

import { refresh } from "next/cache";
import { formText, typedText, type Typed } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import {
  isSignedOut,
  redirectScriptlessPost,
} from "../../shared/supabase/server";
import type { ApplyError } from "./applications";
import { applyToProblem } from "./server";

export type ApplyState =
  | { readonly status: "idle" }
  | {
      readonly status: "failed";
      readonly error: ApplyError;
      readonly typed?: Typed;
    };

export async function applyAction(
  _previous: ApplyState,
  formData: FormData,
): Promise<ApplyState> {
  const typed = typedText(formData, ["message"]);
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" }, typed };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" }, typed };
  }
  const result = await applyToProblem(formText(formData, "problemId"), {
    message: formText(formData, "message"),
    termsVersion: formText(formData, "termsVersion"),
  });
  if (result.ok) {
    refresh();
    return { status: "idle" };
  }
  if (
    result.error.code === "problem-closed" ||
    result.error.code === "terms-changed"
  ) {
    refresh();
  }
  if (result.error.code === "unauthenticated") {
    await redirectScriptlessPost();
  }
  return { status: "failed", error: result.error, typed };
}
