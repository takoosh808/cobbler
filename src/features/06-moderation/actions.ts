"use server";

import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { ReportError, ReportTargetKind } from "./reports";
import { report } from "./server";

export type ReportState =
  | { readonly status: "idle" }
  | { readonly status: "sent" }
  | { readonly status: "failed"; readonly error: ReportError };

export async function reportAction(
  kind: ReportTargetKind,
  targetId: string,
  _previous: ReportState,
  formData: FormData,
): Promise<ReportState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await report(kind, targetId, {
    reason: formText(formData, "reason"),
    details: formText(formData, "details"),
  });
  if (result.ok) {
    return { status: "sent" };
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  return { status: "failed", error: result.error };
}
