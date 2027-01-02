"use client";

import Link from "next/link";
import { Button, Card, FormError, TextField } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import type { CompletePasswordResetError } from "./auth";
import { completePasswordResetAction } from "./email-actions";

const formMessages: Readonly<
  Record<Exclude<CompletePasswordResetError["code"], "session-ended">, string>
> = {
  "invalid-input": "Correct the marked fields.",
  "recovery-required":
    "To set a new password, open a new reset link from your email.",
  "same-password": "Select a password that is different from your current password.",
  "weak-password": "That password is too easy to guess. Select a stronger password.",
  "rejected-password": "We did not accept that password. Select a different password.",
  "rate-limited": "Too many attempts. Wait a few minutes, then try again.",
  unavailable: "We could not change your password. Wait a moment, then try again.",
};

export function NewPasswordForm() {
  const { state, pending, form } = useFormAction(completePasswordResetAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );

  if (state.status === "changed") {
    return (
      <Card title="Password changed" titleAs="h1">
        <p role="status">Use your new password the next time you sign in.</p>
        <p>
          <Link className="text-link" href="/profile">Go to my profile</Link>
        </p>
      </Card>
    );
  }

  const error = state.status === "failed" ? state.error : undefined;

  return (
    <Card title="Set a new password" titleAs="h1">
      <FormError message={error && formMessages[error.code]} />
      {error?.code === "recovery-required" ? (
        <p>
          <Link className="text-link" href="/forgot-password">Request a new reset link</Link>
        </p>
      ) : null}
      <form {...form} className="form">
        <TextField
          name="password"
          label="New password"
          type="password"
          hint="Use 8 characters or more. The limit is 72 bytes."
          autoComplete="new-password"
          minLength={8}
          errors={
            error?.code === "invalid-input" ? error.fields.password : undefined
          }
          required
        />
        <Button type="submit" pending={pending}>
          Change password
        </Button>
      </form>
    </Card>
  );
}
