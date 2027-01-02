"use client";

import {
  Button,
  Card,
  FormError,
  TextAreaField,
  TextField,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { hiddenCharacterRule } from "../02-profiles/characters";
import { submitWorkAction } from "./actions";
import type { SubmitWorkError } from "./jobs";
import { stepMessages } from "./messages";
import type { Submission } from "./rows";
import type { deliveryLimits } from "./schemas";

const formMessages: Readonly<Record<SubmitWorkError["code"], string>> = {
  ...stepMessages,
  "invalid-input": "Correct the marked fields, or reload the page.",
};

export function SubmitWorkForm({
  jobId,
  previous,
  limits,
}: {
  readonly jobId: string;
  readonly previous?: Submission;
  readonly limits: typeof deliveryLimits;
}) {
  const { state, pending, form } = useFormAction(submitWorkAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const error = state.status === "failed" ? state.error : undefined;
  const typed = state.status === "failed" ? state.typed : undefined;
  const fields = error?.code === "invalid-input" ? error.fields : undefined;
  return (
    <Card
      title={previous ? "Resubmit your work" : "Submit your work"}
      focusTarget="result"
    >
      <FormError
        message={error && formMessages[error.code]}
        signedOut={error?.code === "unauthenticated"}
      />
      <form {...form} className="form">
        <input type="hidden" name="jobId" value={jobId} />
        <input type="hidden" name="revision" value={previous?.revision ?? 0} />
        <TextField
          name="link"
          label="Link to your work"
          hint="An https address the vendor can open."
          type="url"
          inputMode="url"
          defaultValue={typed?.["link"] ?? previous?.link}
          maxLength={limits.link}
          errors={fields?.link}
          required
        />
        <TextAreaField
          name="notes"
          label="Notes"
          hint={`Tell what you did and how to do a check of it. Use ${String(limits.notes)} characters or less.`}
          defaultValue={typed?.["notes"] ?? previous?.notes}
          maxLength={limits.notes}
          errors={
            fields?.notes
              ? [
                  `Write notes of ${String(limits.notes)} visible characters or less. ${hiddenCharacterRule}`,
                ]
              : undefined
          }
          required
        />
        <Button type="submit" pending={pending}>
          {previous ? "Resubmit work" : "Submit work"}
        </Button>
      </form>
    </Card>
  );
}
