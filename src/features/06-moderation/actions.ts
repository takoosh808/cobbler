"use server";

import { formText, typedText, type Typed } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import {
  isSignedOut,
  redirectScriptlessPost,
} from "../../shared/supabase/server";
import type { ReportError } from "./reports";
import { report } from "./server";

export type ReportState =
  | { readonly status: "idle" }
  | { readonly status: "sent" }
  | {
      readonly status: "failed";
      readonly error: ReportError;
      readonly typed?: Typed;
    };

export async function reportAction(
  _previous: ReportState,
  formData: FormData,
): Promise<ReportState> {
  const typed = typedText(formData, ["reason", "details"]);
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" }, typed };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" }, typed };
  }
  const result = await report(
    formText(formData, "kind"),
    formText(formData, "targetId"),
    {
      reason: formText(formData, "reason"),
      details: formText(formData, "details"),
    },
  );
  if (result.ok) {
    return { status: "sent" };
  }
  if (result.error.code === "unauthenticated") {
    await redirectScriptlessPost();
  }
  return { status: "failed", error: result.error, typed };
}
