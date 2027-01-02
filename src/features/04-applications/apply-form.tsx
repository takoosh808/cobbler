"use client";

import { Button, Card, FormError, TextAreaField } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { hiddenCharacterRule } from "../02-profiles/characters";
import { applyAction } from "./actions";
import type { ApplyError } from "./applications";

const formMessages: Readonly<Record<ApplyError["code"], string>> = {
  "invalid-input": "Correct the marked field, or reload the page.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "Only developer accounts can apply.",
  "not-found": "This problem does not exist now.",
  "problem-closed": "This problem accepts no new applications.",
  "terms-changed":
    "The reward, \"Expected result\" or \"Done when\" changed while you wrote. Read them above, then send again.",
  "already-applied":
    "You applied to this problem before. Reload the page to see your application.",
  "rate-limited":
    "You sent the maximum number of applications for 24 hours. Try again later.",
  unavailable: "Your application may not have been sent. Check before you send it again.",
};

export function ApplyForm({
  problemId,
  termsVersion,
  maxLength,
}: {
  readonly problemId: string;
  readonly termsVersion: number;
  readonly maxLength: number;
}) {
  const { state, pending, form } = useFormAction(applyAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const error = state.status === "failed" ? state.error : undefined;
  return (
    <Card title="Apply">
      <FormError message={error && formMessages[error.code]} signedOut={error?.code === "unauthenticated"} />
      <form {...form} className="form">
        <input type="hidden" name="problemId" value={problemId} />
        <input type="hidden" name="termsVersion" value={termsVersion} />
        <TextAreaField
          name="message"
          label="Message to the vendor"
          hint={`Tell how you will solve it. Use ${String(maxLength)} characters or less. You can apply only one time. You cannot edit it later.`}
          defaultValue={
            state.status === "failed" ? state.typed?.["message"] : undefined
          }
          maxLength={maxLength}
          errors={
            error?.code === "invalid-input" && error.fields.message
              ? [
                  `Write a message of ${String(maxLength)} visible characters or less. ${hiddenCharacterRule}`,
                ]
              : undefined
          }
          required
        />
        <Button type="submit" pending={pending}>
          Send application
        </Button>
      </form>
    </Card>
  );
}
