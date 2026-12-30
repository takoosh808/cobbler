"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { Result } from "../../shared";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type {
  AcceptWorkError,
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
  | { readonly status: "failed"; readonly error: Failure };

interface Unreachable {
  readonly code: "unavailable";
}

async function step<Failure extends { readonly code: string }>(
  run: () => Promise<Result<Job, Failure>>,
): Promise<ActionState<Failure | Unreachable>> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await run();
  if (result.ok) {
    refresh();
    return { status: "idle" };
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  return { status: "failed", error: result.error };
}

export async function pickAction(
  problemId: string,
  developerId: string,
): Promise<ActionState<PickError>> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await pickDeveloper(problemId, developerId);
  if (result.ok) {
    redirect(`/jobs/${result.value.id.value}`);
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  return { status: "failed", error: result.error };
}

export async function submitWorkAction(
  jobId: string,
  _previous: ActionState<SubmitWorkError>,
  formData: FormData,
): Promise<ActionState<SubmitWorkError>> {
  return step(() =>
    submitWork(jobId, {
      revision: formText(formData, "revision"),
      link: formText(formData, "link"),
      notes: formText(formData, "notes"),
    }),
  );
}

export async function requestChangesAction(
  jobId: string,
  _previous: ActionState<RequestChangesError>,
  formData: FormData,
): Promise<ActionState<RequestChangesError>> {
  return step(() =>
    requestChanges(jobId, {
      revision: formText(formData, "revision"),
      note: formText(formData, "note"),
    }),
  );
}

export async function acceptWorkAction(
  jobId: string,
  _previous: ActionState<AcceptWorkError>,
  formData: FormData,
): Promise<ActionState<AcceptWorkError>> {
  return step(() =>
    acceptWork(jobId, { revision: formText(formData, "revision") }),
  );
}

export async function confirmPaymentAction(jobId: string) {
  return step(() => confirmPayment(jobId));
}

export async function cancelJobAction(jobId: string) {
  return step(() => cancelJob(jobId));
}
