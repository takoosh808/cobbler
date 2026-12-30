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
}: {
  readonly jobId: string;
  readonly recorded: boolean;
}) {
  const [state, action, pending] = useActionState(
    cancelJobAction.bind(null, jobId),
    initial,
  );
  return (
    <form action={action} className="form">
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
        question={
          recorded
            ? "This ends the job permanently and reopens the problem. Your profile will show this: cancelled after submitted work, with no resubmission after a change request."
            : "This ends the job permanently and reopens the problem. Then you can pick an applicant again."
        }
        confirmLabel="Confirm cancellation"
        pending={pending}
      />
    </form>
  );
}
