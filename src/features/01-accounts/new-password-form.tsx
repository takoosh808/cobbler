"use client";

import Link from "next/link";
import { Button, Card, FormError, TextField } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import type { CompletePasswordResetError } from "./auth";
import { completePasswordResetAction } from "./email-actions";

const formMessages: Readonly<
  Record<Exclude<CompletePasswordResetError["code"], "session-ended">, string>
> = {
  "invalid-input": "Check the highlighted fields.",
  "recovery-required":
    "To set a new password, open a fresh reset link from your email.",
  "same-password": "Choose a password that is different from your current one.",
  "weak-password": "That password is too easy to guess. Choose a stronger one.",
  "rejected-password": "That password was not accepted. Choose a different one.",
  "rate-limited": "Too many attempts. Wait a few minutes, then try again.",
  unavailable: "We could not change your password. Try again in a moment.",
};

export function NewPasswordForm() {
  const { state, pending, form } = useFormAction(completePasswordResetAction, {
    status: "idle",
  });

  if (state.status === "changed") {
    return (
      <Card title="Password changed" titleAs="h1">
        <p role="status">Use your new password the next time you sign in.</p>
        <p>
          <Link href="/profile">Go to my profile</Link>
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
          <Link href="/forgot-password">Request a new reset link</Link>
        </p>
      ) : null}
      <form {...form} className="form">
        <TextField
          name="password"
          label="New password"
          type="password"
          hint="At least 8 characters. Very long passwords are refused: the limit is 72 bytes."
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
