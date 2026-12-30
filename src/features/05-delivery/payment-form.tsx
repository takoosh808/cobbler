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
    confirmPaymentAction.bind(null, jobId),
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
        label={label}
        question="A confirmation cannot be taken back."
        confirmLabel="Yes, confirm"
        pending={pending}
      />
    </form>
  );
}
