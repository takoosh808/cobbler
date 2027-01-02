"use client";

import { useActionState } from "react";
import { ConfirmButton, FormError } from "../../shared/ui";
import { closeProblemAction, type CloseProblemState } from "./actions";
import type { CloseProblemError } from "./problems";

const messages: Readonly<Record<CloseProblemError["code"], string>> = {
  unauthenticated: "You are signed out. Sign in, then try again.",
  "not-found": "We could not find that problem in your problems.",
  "problem-closed": "This problem is closed.",
  unavailable: "The problem may not have been closed. Check before you try again.",
};

const initial: CloseProblemState = { status: "idle" };

export function CloseProblemForm({
  problemId,
  label = "Close problem",
  question = "You cannot undo this. Developers cannot apply to a closed problem. You cannot edit or reopen it.",
  confirmLabel = "Close permanently",
}: {
  readonly problemId: string;
  readonly label?: string;
  readonly question?: string;
  readonly confirmLabel?: string;
}) {
  const [state, action, pending] = useActionState(
    closeProblemAction,
    initial,
  );
  return (
    <form action={action} className="form">
      <input type="hidden" name="problemId" value={problemId} />
      <FormError
        message={
          state.status === "failed" ? messages[state.error.code] : undefined
        }
        signedOut={
          state.status === "failed" && state.error.code === "unauthenticated"
        }
      />
      <ConfirmButton
        label={label}
        question={question}
        confirmLabel={confirmLabel}
        pending={pending}
      />
    </form>
  );
}
