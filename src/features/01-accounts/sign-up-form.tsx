"use client";

import Link from "next/link";
import {
  Button,
  Card,
  CheckboxField,
  FormError,
  SelectField,
  TextField,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { signUpAction } from "./actions";
import type { Role, SignUpError, SignUpField } from "./auth";
import { EmailRequestForm } from "./email-request-form";

const formMessages: Readonly<Record<SignUpError["code"], string>> = {
  "invalid-input": "Check the highlighted fields.",
  "weak-password": "That password is too easy to guess. Choose a stronger one.",
  "rate-limited": "Too many attempts. Wait a few minutes, then try again.",
  unavailable: "We could not create your account. Try again in a moment.",
};

const fieldMessages: Readonly<Record<SignUpField, string>> = {
  email: "Enter a valid email address.",
  password: "Use 8 to 72 characters.",
  role: "Choose business or developer.",
  displayName: "Enter a name of 1 to 80 characters, on one line.",
  confirmedAdult: "You must confirm that you are 18 or older.",
};

const roleLabels: Readonly<Record<Role, string>> = {
  business: "Business, I have problems to solve",
  developer: "Developer, I want to solve them",
};

export function SignUpForm() {
  const { state, pending, form } = useFormAction(signUpAction, {
    status: "idle",
  });

  if (state.status === "confirm-email") {
    return (
      <Card title="Check your email" titleAs="h1">
        <p role="status">
          If an account can be created for that address, we have sent it a
          confirmation link. Open the link, then sign in.
        </p>
        <EmailRequestForm kind="confirmation" email={state.email} />
        <p>
          <Link href="/sign-in">Go to sign in</Link>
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
        <SelectField
          name="role"
          label="I am signing up as a"
          placeholder="Choose one"
          options={[
            { value: "business", label: roleLabels.business },
            { value: "developer", label: roleLabels.developer },
          ]}
          errors={errorsFor("role")}
          required
        />
        <TextField
          name="displayName"
          label="Display name"
          hint="Shown on your profile."
          autoComplete="name"
          maxLength={80}
          errors={errorsFor("displayName")}
          required
        />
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
          hint="At least 8 characters."
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          errors={errorsFor("password")}
          required
        />
        <CheckboxField
          name="confirmedAdult"
          label="I confirm that I am 18 or older."
          errors={errorsFor("confirmedAdult")}
          required
        />
        <Button type="submit" pending={pending}>
          Create account
        </Button>
      </form>
      <p>
        Already have an account? <Link href="/sign-in">Sign in</Link>
      </p>
    </Card>
  );
}
