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
  "invalid-input": "Check the highlighted field.",
};

export function ReviewForms({
  jobId,
  revision,
  noteLimit,
}: {
  readonly jobId: string;
  readonly revision: number;
  readonly noteLimit: number;
}) {
  const accept = useFormAction(acceptWorkAction.bind(null, jobId), {
    status: "idle",
  });
  const changes = useFormAction(requestChangesAction.bind(null, jobId), {
    status: "idle",
  });
  const acceptError =
    accept.state.status === "failed" ? accept.state.error : undefined;
  const changeError =
    changes.state.status === "failed" ? changes.state.error : undefined;
  return (
    <>
      <Card title="Accept the work">
        <FormError message={acceptError && acceptMessages[acceptError.code]} />
        <form {...accept.form} className="form">
          <input type="hidden" name="revision" value={revision} />
          <ConfirmButton
            label="Accept work"
            question="Accepting is final. You cannot ask for changes afterwards, and payment comes next."
            confirmLabel="Confirm acceptance"
            pending={accept.pending}
          />
        </form>
      </Card>
      <Card title="Ask for changes">
        <FormError message={changeError && changeMessages[changeError.code]} />
        <form {...changes.form} className="form">
          <input type="hidden" name="revision" value={revision} />
          <TextAreaField
            name="note"
            label="What needs to change"
            maxLength={noteLimit}
            errors={
              changeError?.code === "invalid-input" && changeError.fields.note
                ? [
                    `Write a note of up to ${String(noteLimit)} visible characters. ${hiddenCharacterRule}`,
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
