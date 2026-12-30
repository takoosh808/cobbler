"use client";

import { useActionState } from "react";
import { ConfirmButton, FormError } from "../../shared/ui";
import { closeProblemAction, type CloseProblemState } from "./actions";
import type { CloseProblemError } from "./problems";

const messages: Readonly<Record<CloseProblemError["code"], string>> = {
  unauthenticated: "You are signed out. Sign in, then try again.",
  "not-found": "We could not find that problem among yours.",
  "problem-closed": "This problem is already closed.",
  unavailable: "We could not close the problem. Try again in a moment.",
};

const initial: CloseProblemState = { status: "idle" };

export function CloseProblemForm({
  problemId,
}: {
  readonly problemId: string;
}) {
  const [state, action, pending] = useActionState(
    closeProblemAction.bind(null, problemId),
    initial,
  );
  return (
    <form action={action} className="form">
      <FormError
        message={
          state.status === "failed" ? messages[state.error.code] : undefined
        }
      />
      <ConfirmButton
        label="Close problem"
        question="Closing is final. Developers can no longer apply, and you cannot edit or reopen it."
        confirmLabel="Close for good"
        pending={pending}
      />
    </form>
  );
}
