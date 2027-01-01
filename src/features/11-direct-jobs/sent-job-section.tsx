import "server-only";
import type { ReactNode } from "react";
import { Card } from "../../shared/ui";
import { CloseProblemForm } from "../03-problems/close-form";
import type { ProblemState, Recipient } from "../03-problems/problems";
import { AnswerForms } from "./answer-forms";

function outcome(
  state: ProblemState,
  recipient: Recipient,
  sender: boolean,
): string {
  if (recipient.refused) {
    return sender
      ? `${recipient.name} refused this job.`
      : "You refused this job.";
  }
  if (state.status === "open") {
    return sender
      ? `${recipient.name} has not answered.`
      : "Accept the job to start it, or refuse it.";
  }
  if (state.taken) {
    return sender
      ? `${recipient.name} accepted this job.`
      : "You accepted this job.";
  }
  return sender
    ? "This job is closed. To try again, send a new job."
    : "This job is closed.";
}

export function SentJobSection({
  problemId,
  state,
  recipient,
  businessName,
  viewer,
  jobCard,
  record,
}: {
  readonly problemId: string;
  readonly state: ProblemState;
  readonly recipient: Recipient;
  readonly businessName: string;
  readonly viewer: "business" | "developer";
  readonly jobCard: ReactNode;
  readonly record: ReactNode;
}) {
  const sender = viewer === "business";
  const open = state.status === "open";
  return (
    <>
      {jobCard}
      {record}
      <Card
        title={
          sender
            ? `Sent to ${recipient.name}`
            : `${businessName} sent this job to you`
        }
      >
        <p>
          Only {sender ? recipient.name : businessName} and you can see this
          job.
        </p>
        <p>{outcome(state, recipient, sender)}</p>
        {open && sender ? (
          <CloseProblemForm
            problemId={problemId}
            label="Withdraw job"
            question={`You cannot undo this. ${recipient.name} can no longer accept the job.`}
          />
        ) : null}
        {open && !sender ? <AnswerForms problemId={problemId} /> : null}
      </Card>
    </>
  );
}
