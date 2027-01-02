"use client";

import { useActionState } from "react";
import { ConfirmButton, FormError } from "../../shared/ui";
import { cancelJobAction, type ActionState } from "./actions";
import type { CancelJobError } from "./jobs";
import { stepMessages } from "./messages";

const initial: ActionState<CancelJobError> = { status: "idle" };

export function CancelJobForm({
  jobId,
  recorded,
  unpaid,
}: {
  readonly jobId: string;
  readonly recorded: boolean;
  readonly unpaid: boolean;
}) {
  const reopens = unpaid
    ? "The problem opens again only if you are still an approved professor."
    : "This reopens the problem.";
  const next = unpaid ? "" : " Then you can pick an applicant again.";
  const [state, action, pending] = useActionState(
    cancelJobAction,
    initial,
  );
  return (
    <form action={action} className="form">
      <input type="hidden" name="jobId" value={jobId} />
      <FormError
        message={
          state.status === "failed"
            ? stepMessages[state.error.code]
            : undefined
        }
      />
      <ConfirmButton
        label="Cancel job"
        dismissLabel="Keep the job"
        question={`This ends the job permanently. ${reopens}${
          recorded
            ? " Your profile will show this: cancelled after submitted work, with no resubmission after a change request."
            : next
        }`}
        confirmLabel="Confirm cancellation"
        pending={pending}
      />
    </form>
  );
}
