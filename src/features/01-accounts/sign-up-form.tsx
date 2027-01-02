"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Button,
  Card,
  CheckboxField,
  FormError,
  TextField,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { signUpAction } from "./actions";
import type { SignUpError, SignUpField } from "./auth";
import { EmailRequestForm } from "./email-request-form";
import { SecurityCheck } from "./security-check";

const formMessages: Readonly<Record<SignUpError["code"], string>> = {
  "invalid-input": "Correct the marked fields.",
  "captcha-failed":
    "The security check is not complete or did not pass. Wait for it, then send the form again.",
  "rate-limited": "Too many attempts. Wait a few minutes, then try again.",
  unavailable: "We could not make your account. Wait a moment, then try again.",
};

const fieldMessages: Readonly<Record<SignUpField, string>> = {
  email: "Enter a valid email address.",
  confirmedAdult: "You must confirm that you are 18 or older.",
};

export function SignUpForm({ siteKey }: { readonly siteKey: string }) {
  const [blocked, setBlocked] = useState(false);
  const { state, pending, form } = useFormAction(signUpAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );

  if (state.status === "confirm-email") {
    return (
      <Card title="Look at your email" titleAs="h1">
        <p role="status">
          If we can make an account for that address, we sent it a confirmation
          link. Open the link. Then select your password and finish your
          account.
        </p>
        <EmailRequestForm
          kind="confirmation"
          email={state.email}
          siteKey={siteKey}
        />
        <p>
          No email? Possibly, you have an account.{" "}
          <Link href="/sign-in">Go to sign in</Link> or{" "}
          <Link href="/forgot-password">reset your password</Link>.
        </p>
      </Card>
    );
  }

  const error = state.status === "failed" ? state.error : undefined;
  const errorsFor = (field: SignUpField) =>
    error?.code === "invalid-input" && error.fields[field]
      ? [fieldMessages[field]]
      : undefined;

  return (
    <Card title="Sign up" titleAs="h1">
      <FormError message={error && formMessages[error.code]} />
      <form {...form} className="form">
        <TextField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          maxLength={254}
          errors={errorsFor("email")}
          required
        />
        <CheckboxField
          name="confirmedAdult"
          label="I confirm that I am 18 or older."
          errors={errorsFor("confirmedAdult")}
          required
        />
        <SecurityCheck
          siteKey={siteKey}
          attempt={state}
          onBlocked={setBlocked}
        />
        <Button type="submit" pending={pending}
          disabled={blocked}>
          Send confirmation link
        </Button>
      </form>
      <p>
        Already have an account? <Link href="/sign-in">Sign in</Link>
      </p>
    </Card>
  );
}
