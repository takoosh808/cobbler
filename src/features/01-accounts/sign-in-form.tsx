"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Card, FormError, TextField } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { signInAction } from "./actions";
import type { SignInError, SignInField } from "./auth";
import { SecurityCheck } from "./security-check";

const formMessages: Readonly<Record<SignInError["code"], string>> = {
  "invalid-input": "Correct the marked fields.",
  "captcha-failed":
    "The security check is not complete or did not pass. Wait for it, then send the form again.",
  "invalid-credentials": "The email or password is not correct.",
  "rate-limited": "Too many attempts. Wait a few minutes, then try again.",
  unavailable: "We could not sign you in. Wait a moment, then try again.",
};

const fieldMessages: Readonly<Record<SignInField, string>> = {
  email: "Enter a valid email address.",
  password: "Enter your password.",
};

export function SignInForm({ siteKey }: { readonly siteKey: string }) {
  const [blocked, setBlocked] = useState(false);
  const { state, pending, form } = useFormAction(signInAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const error = state.status === "failed" ? state.error : undefined;
  const errorsFor = (field: SignInField) =>
    error?.code === "invalid-input" && error.fields[field]
      ? [fieldMessages[field]]
      : undefined;

  return (
    <Card title="Sign in" titleAs="h1">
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
        <TextField
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          maxLength={72}
          errors={errorsFor("password")}
          required
        />
        <SecurityCheck
          siteKey={siteKey}
          attempt={state}
          onBlocked={setBlocked}
        />
        <Button type="submit" pending={pending}
          disabled={blocked}>
          Sign in
        </Button>
      </form>
      <p>
        <Link href="/forgot-password">Forgot your password?</Link>
      </p>
      <p>
        New to vend/r? <Link href="/sign-up">Sign up</Link>
      </p>
    </Card>
  );
}
