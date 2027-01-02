"use client";

import {
  Button,
  Card,
  ConfirmButton,
  FormError,
  TextAreaField,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { hiddenCharacterRule } from "../02-profiles/characters";
import { acceptWorkAction, requestChangesAction } from "./actions";
import type { AcceptWorkError, RequestChangesError } from "./jobs";
import { stepMessages } from "./messages";

const acceptMessages: Readonly<Record<AcceptWorkError["code"], string>> = {
  ...stepMessages,
  "invalid-input": "Reload the page, then try again.",
};

const changeMessages: Readonly<Record<RequestChangesError["code"], string>> = {
  ...stepMessages,
  "invalid-input": "Correct the marked field.",
};

export function ReviewForms({
  jobId,
  revision,
  noteLimit,
  unpaid,
}: {
  readonly jobId: string;
  readonly revision: number;
  readonly noteLimit: number;
  readonly unpaid: boolean;
}) {
  const accept = useFormAction(acceptWorkAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const changes = useFormAction(requestChangesAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const acceptError =
    accept.state.status === "failed" ? accept.state.error : undefined;
  const changeError =
    changes.state.status === "failed" ? changes.state.error : undefined;
  return (
    <>
      <Card title="Accept the work">
        <FormError
          message={acceptError && acceptMessages[acceptError.code]}
          signedOut={acceptError?.code === "unauthenticated"}
        />
        <form {...accept.form} className="form">
          <input type="hidden" name="jobId" value={jobId} />
          <input type="hidden" name="revision" value={revision} />
          <ConfirmButton
            label="Accept work"
            question={`You cannot undo this. After you accept, you cannot ask for changes. ${unpaid ? "This completes the job." : "Payment is the next step."}`}
            confirmLabel="Confirm acceptance"
            pending={accept.pending}
          />
        </form>
      </Card>
      <Card title="Ask for changes">
        <FormError message={changeError && changeMessages[changeError.code]} signedOut={changeError?.code === "unauthenticated"} />
        <form {...changes.form} className="form">
          <input type="hidden" name="jobId" value={jobId} />
          <input type="hidden" name="revision" value={revision} />
          <TextAreaField
            name="note"
            label="What must change"
            defaultValue={
              changes.state.status === "failed"
                ? changes.state.typed?.["note"]
                : undefined
            }
            maxLength={noteLimit}
            errors={
              changeError?.code === "invalid-input" && changeError.fields.note
                ? [
                    `Write a note of ${String(noteLimit)} visible characters or less. ${hiddenCharacterRule}`,
                  ]
                : undefined
            }
            required
          />
          <Button type="submit" variant="secondary" pending={changes.pending}>
            Request changes
          </Button>
        </form>
      </Card>
    </>
  );
}
