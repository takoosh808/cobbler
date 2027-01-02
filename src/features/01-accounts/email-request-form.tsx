"use client";

import { useState } from "react";
import { Button, FormError, FormStatus, TextField } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import {
  requestPasswordResetAction,
  resendConfirmationAction,
} from "./email-actions";
import type { EmailRequestError } from "./auth";
import { SecurityCheck } from "./security-check";

const requests = {
  reset: {
    action: requestPasswordResetAction,
    fieldId: "reset-email",
    label: "Send reset link",
  },
  confirmation: {
    action: resendConfirmationAction,
    fieldId: "confirmation-email",
    label: "Resend confirmation email",
  },
} as const;

const formMessages: Readonly<Record<EmailRequestError["code"], string>> = {
  "invalid-input": "Enter a valid email address.",
  "captcha-failed":
    "The security check is not complete or did not pass. Wait for it, then send the form again.",
  "rate-limited": "Too many attempts. Wait a few minutes, then try again.",
  unavailable: "We could not send the email. Wait a moment, then try again.",
};

export function EmailRequestForm({
  kind,
  email,
  siteKey,
}: {
  readonly kind: keyof typeof requests;
  readonly email?: string;
  readonly siteKey: string;
}) {
  const [blocked, setBlocked] = useState(false);
  const { action, fieldId, label } = requests[kind];
  const { state, pending, form } = useFormAction(
    action,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const error = state.status === "failed" ? state.error : undefined;

  return (
    <form {...form} className="form">
      <FormError message={error && formMessages[error.code]} />
      {email === undefined ? (
        <TextField
          id={fieldId}
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          maxLength={254}
          errors={
            error?.code === "invalid-input"
              ? [formMessages["invalid-input"]]
              : undefined
          }
          required
        />
      ) : (
        <input type="hidden" name="email" value={email} />
      )}
      <FormStatus
        message={
          state.status === "sent" && !pending
            ? "If an account exists for that address, we sent an email."
            : undefined
        }
      />
      <SecurityCheck
          siteKey={siteKey}
          attempt={state}
          onBlocked={setBlocked}
        />
      <Button
        type="submit"
        variant={email === undefined ? "primary" : "secondary"}
        pending={pending}
          disabled={blocked}
      >
        {label}
      </Button>
    </form>
  );
}
