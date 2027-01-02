"use client";

import { useActionState } from "react";
import { ConfirmButton, FormError } from "../../shared/ui";
import { pickAction, type ActionState } from "./actions";
import type { PickError } from "./jobs";
import { pickMessages } from "./messages";

const initial: ActionState<PickError> = { status: "idle" };

export function PickDeveloperForm({
  problemId,
  developerId,
  developerName,
}: {
  readonly problemId: string;
  readonly developerId: string;
  readonly developerName: string;
}) {
  const [state, action, pending] = useActionState(pickAction, initial);
  return (
    <form action={action} className="form">
      <input type="hidden" name="problemId" value={problemId} />
      <input type="hidden" name="developerId" value={developerId} />
      <FormError
        message={
          state.status === "failed"
            ? pickMessages[state.error.code]
            : undefined
        }
        signedOut={
          state.status === "failed" && state.error.code === "unauthenticated"
        }
      />
      <ConfirmButton
        label={`Pick ${developerName}`}
        question="The problem will accept no more applications. You can cancel the job before the developer submits work. You can also cancel if you ask for changes and get no resubmission in 14 days. In 24 hours, you can pick 3 times for one problem and 30 times in total."
        confirmLabel="Confirm pick"
        pending={pending}
      />
    </form>
  );
}
