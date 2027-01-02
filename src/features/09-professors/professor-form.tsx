"use client";

import { Button, FormError, TextAreaField } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { requestProfessorAction } from "./actions";
import type { RequestProfessorError } from "./professors";

const messages: Readonly<Record<RequestProfessorError["code"], string>> = {
  "invalid-input": "Correct the marked field.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "Only vendor accounts can ask to be a professor.",
  "already-requested": "You asked before. Reload the page.",
  unavailable: "Your request may not have been sent. Check before you send it again.",
};

export function ProfessorForm({ maxLength }: { readonly maxLength: number }) {
  const { state, pending, form } = useFormAction(requestProfessorAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const error = state.status === "failed" ? state.error : undefined;
  return (
    <>
      <FormError message={error && messages[error.code]} signedOut={error?.code === "unauthenticated"} />
      <form {...form} className="form">
        <TextAreaField
          name="details"
          label="Where you teach"
          hint={`Tell the school, the course and how the site owner can check this. Use ${String(maxLength)} characters or less. Only you and the site owner can read it.`}
          defaultValue={
            state.status === "failed" ? state.typed?.["details"] : undefined
          }
          maxLength={maxLength}
          errors={
            error?.code === "invalid-input" && error.fields.details
              ? [`Write ${String(maxLength)} visible characters or less.`]
              : undefined
          }
          required
        />
        <Button type="submit" variant="secondary" pending={pending}>
          Ask to be a professor
        </Button>
      </form>
    </>
  );
}
