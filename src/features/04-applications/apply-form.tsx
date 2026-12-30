"use client";

import { Button, Card, FormError, TextAreaField } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { hiddenCharacterRule } from "../02-profiles/characters";
import { applyAction } from "./actions";
import type { ApplyError } from "./applications";

const formMessages: Readonly<Record<ApplyError["code"], string>> = {
  "invalid-input": "Check the highlighted field, or reload the page.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "Only developer accounts can apply.",
  "not-found": "This problem no longer exists.",
  "problem-closed": "This problem is closed to new applications.",
  "terms-changed":
    "The reward or \"Done when\" changed while you were writing. Check them above, then send again.",
  "already-applied":
    "You have already applied to this problem. Reload the page to see it.",
  unavailable: "We could not send your application. Try again in a moment.",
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
  const { state, pending, form } = useFormAction(
    applyAction.bind(null, problemId),
    { status: "idle" },
  );
  const error = state.status === "failed" ? state.error : undefined;
  return (
    <Card title="Apply">
      <FormError message={error && formMessages[error.code]} />
      <form {...form} className="form">
        <input type="hidden" name="termsVersion" value={termsVersion} />
        <TextAreaField
          name="message"
          label="Message to the business"
          hint={`How you would solve it. Up to ${String(maxLength)} characters. You can apply once and cannot edit it later.`}
          maxLength={maxLength}
          errors={
            error?.code === "invalid-input" && error.fields.message
              ? [
                  `Write a message of up to ${String(maxLength)} visible characters. ${hiddenCharacterRule}`,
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
