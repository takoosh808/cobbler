"use client";

import { useActionState } from "react";
import { ConfirmButton, FormError } from "../../shared/ui";
import {
  acceptOfferAction,
  refuseOfferAction,
  type AnswerState,
} from "./actions";
import type { AnswerError } from "./offers";

const messages: Readonly<Record<AnswerError["code"], string>> = {
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "Your account cannot answer this job.",
  "not-found": "We could not find that job.",
  closed: "This job is closed.",
  unavailable: "Your answer may not have been saved. Check before you send it again.",
};

const initial: AnswerState = { status: "idle" };

function message(state: AnswerState): string | undefined {
  return state.status === "failed" ? messages[state.error.code] : undefined;
}

function signedOut(state: AnswerState): boolean {
  return state.status === "failed" && state.error.code === "unauthenticated";
}

export function AnswerForms({ problemId }: { readonly problemId: string }) {
  const [accepted, accept, accepting] = useActionState(
    acceptOfferAction,
    initial,
  );
  const [refused, refuse, refusing] = useActionState(
    refuseOfferAction,
    initial,
  );
  return (
    <>
      <form action={accept} className="form">
        <input type="hidden" name="problemId" value={problemId} />
        <FormError
          message={message(accepted)}
          signedOut={signedOut(accepted)}
        />
        <ConfirmButton
          label="Accept job"
          dismissLabel="Not now"
          question="You agree to do this work. After this, only the vendor can cancel the job."
          confirmLabel="Confirm acceptance"
          pending={accepting}
        />
      </form>
      <form action={refuse} className="form">
        <input type="hidden" name="problemId" value={problemId} />
        <FormError
          message={message(refused)}
          signedOut={signedOut(refused)}
        />
        <ConfirmButton
          label="Refuse job"
          dismissLabel="Keep the job"
          question="You cannot undo this. The vendor will see that you refused."
          confirmLabel="Confirm refusal"
          pending={refusing}
        />
      </form>
    </>
  );
}
