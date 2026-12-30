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
import { completeAccountAction } from "./actions";
import type { Role } from "./auth";
import type { CompleteAccountError, CompleteAccountField } from "./completion";

const formMessages: Readonly<Record<Exclude<CompleteAccountError["code"], "session-ended">, string>> = {
  "invalid-input": "Check the highlighted fields.",
  "proof-required": "To finish your account, open a fresh link from your email.",
  "weak-password": "That password is too easy to guess. Choose a stronger one.",
  "rejected-password": "That password was not accepted. Choose a different one.",
  "rate-limited": "Too many attempts. Wait a few minutes, then try again.",
  unavailable: "We could not create your account. Try again in a moment.",
};

const fieldMessages: Readonly<Record<Exclude<CompleteAccountField, "password">, string>> = {
  role: "Choose business or developer.",
  displayName: "Enter a name of 1 to 80 visible characters, on one line.",
  confirmedAdult: "You must confirm that you are 18 or older.",
};

const roleLabels: Readonly<Record<Role, string>> = {
  business: "Business, I have problems to solve",
  developer: "Developer, I want to solve them",
};

export function FinishAccountForm() {
  const { state, pending, form } = useFormAction(completeAccountAction, {
    status: "idle",
  });
  const error = state.status === "failed" ? state.error : undefined;
  const errorsFor = (field: keyof typeof fieldMessages) =>
    error?.code === "invalid-input" && error.fields[field]
      ? [fieldMessages[field]]
      : undefined;

  return (
    <Card title="Finish your account" titleAs="h1">
      <FormError message={error && formMessages[error.code]} />
      {error?.code === "proof-required" ? (
        <p>
          <Link href="/forgot-password">Email me a new link</Link>
        </p>
      ) : null}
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
          name="password"
          label="Password"
          type="password"
          hint="At least 8 characters. Very long passwords are refused: the limit is 72 bytes."
          autoComplete="new-password"
          minLength={8}
          errors={
            error?.code === "invalid-input" ? error.fields.password : undefined
          }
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
    </Card>
  );
}
