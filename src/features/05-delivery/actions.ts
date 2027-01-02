"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { Result, Unauthenticated } from "../../shared";
import { formText, typedText, type Typed } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import {
  isSignedOut,
  redirectScriptlessPost,
} from "../../shared/supabase/server";
import type {
  AcceptWorkError,
  CancelJobError,
  ConfirmPaymentError,
  PickError,
  RequestChangesError,
  SubmitWorkError,
} from "./jobs";
import type { Job } from "./rows";
import {
  acceptWork,
  cancelJob,
  confirmPayment,
  pickDeveloper,
  requestChanges,
  submitWork,
} from "./server";

export type ActionState<Failure> =
  | { readonly status: "idle" }
  | {
      readonly status: "failed";
      readonly error: Failure;
      readonly typed?: Typed;
    };

interface Unreachable {
  readonly code: "unavailable";
}

async function step<Failure extends { readonly code: string }>(
  run: () => Promise<Result<Job, Failure>>,
  typed?: Typed,
): Promise<ActionState<Failure | Unreachable | Unauthenticated>> {
  const kept = typed && { typed };
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" }, ...kept };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" }, ...kept };
  }
  const result = await run();
  if (result.ok) {
    refresh();
    return { status: "idle" };
  }
  if (result.error.code === "unauthenticated") {
    await redirectScriptlessPost();
  }
  return { status: "failed", error: result.error, ...kept };
}

export async function pickAction(
  _previous: ActionState<PickError>,
  formData: FormData,
): Promise<ActionState<PickError>> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" } };
  }
  const result = await pickDeveloper(
    formText(formData, "problemId"),
    formText(formData, "developerId"),
  );
  if (result.ok) {
    redirect(`/jobs/${result.value.id.value}`);
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  return { status: "failed", error: result.error };
}

export async function submitWorkAction(
  _previous: ActionState<SubmitWorkError>,
  formData: FormData,
): Promise<ActionState<SubmitWorkError>> {
  return step(
    () =>
      submitWork(formText(formData, "jobId"), {
        revision: formText(formData, "revision"),
        link: formText(formData, "link"),
        notes: formText(formData, "notes"),
      }),
    typedText(formData, ["notes", "link"]),
  );
}

export async function requestChangesAction(
  _previous: ActionState<RequestChangesError>,
  formData: FormData,
): Promise<ActionState<RequestChangesError>> {
  return step(
    () =>
      requestChanges(formText(formData, "jobId"), {
        revision: formText(formData, "revision"),
        note: formText(formData, "note"),
      }),
    typedText(formData, ["note"]),
  );
}

export async function acceptWorkAction(
  _previous: ActionState<AcceptWorkError>,
  formData: FormData,
): Promise<ActionState<AcceptWorkError>> {
  return step(() =>
    acceptWork(formText(formData, "jobId"), { revision: formText(formData, "revision") }),
  );
}

export async function confirmPaymentAction(
  _previous: ActionState<ConfirmPaymentError>,
  formData: FormData,
) {
  return step(() => confirmPayment(formText(formData, "jobId")));
}

export async function cancelJobAction(
  _previous: ActionState<CancelJobError>,
  formData: FormData,
) {
  return step(() => cancelJob(formText(formData, "jobId")));
}
