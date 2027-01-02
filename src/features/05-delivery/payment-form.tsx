"use client";

import { useActionState } from "react";
import { ConfirmButton, FormError } from "../../shared/ui";
import { confirmPaymentAction, type ActionState } from "./actions";
import type { ConfirmPaymentError } from "./jobs";
import { stepMessages } from "./messages";

const initial: ActionState<ConfirmPaymentError> = { status: "idle" };

export function ConfirmPaymentForm({
  jobId,
  label,
}: {
  readonly jobId: string;
  readonly label: string;
}) {
  const [state, action, pending] = useActionState(
    confirmPaymentAction,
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
        signedOut={
          state.status === "failed" && state.error.code === "unauthenticated"
        }
      />
      <ConfirmButton
        label={label}
        question="You cannot undo a confirmation."
        confirmLabel="Yes, confirm"
        pending={pending}
      />
    </form>
  );
}
