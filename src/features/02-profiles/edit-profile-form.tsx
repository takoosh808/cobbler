"use client";

import Link from "next/link";
import {
  Button,
  Card,
  FormError,
  FormStatus,
  TextAreaField,
  TextField,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { hiddenCharacterRule } from "./characters";
import { updateProfileAction } from "./actions";
import type { Profile, ProfileField, UpdateProfileError } from "./profiles";

const formMessages: Readonly<Record<UpdateProfileError["code"], string>> = {
  "invalid-input": "Correct the marked fields.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  "not-found": "We could not find your profile.",
  unavailable: "Your profile may not have been saved. Check before you send it again.",
};

const fieldMessages: Readonly<Record<Exclude<ProfileField, "websiteUrl">, string>> = {
  displayName: "Enter a name of 1 to 80 characters, on one line.",
  bio: `Use 1000 characters or less. ${hiddenCharacterRule}`,
};

export function EditProfileForm({ profile }: { readonly profile: Profile }) {
  const { state, pending, form } = useFormAction(updateProfileAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const error = state.status === "failed" ? state.error : undefined;
  const typed = state.status === "idle" ? undefined : state.typed;
  const errorsFor = (field: keyof typeof fieldMessages) =>
    error?.code === "invalid-input" && error.fields[field]
      ? [fieldMessages[field]]
      : undefined;

  return (
    <Card title="Edit profile" titleAs="h1">
      <FormError message={error && formMessages[error.code]} signedOut={error?.code === "unauthenticated"} />
      <form {...form} className="form">
        <TextField
          name="displayName"
          label="Display name"
          autoComplete="name"
          defaultValue={typed?.["displayName"] ?? profile.displayName}
          maxLength={80}
          errors={errorsFor("displayName")}
          required
        />
        <TextAreaField
          name="bio"
          label="Bio"
          hint="Optional. Use 1000 characters or less."
          defaultValue={typed?.["bio"] ?? profile.bio}
          maxLength={1000}
          errors={errorsFor("bio")}
        />
        <TextField
          name="websiteUrl"
          label="Website"
          type="url"
          inputMode="url"
          autoComplete="url"
          hint="Optional. Must start with https://"
          defaultValue={typed?.["websiteUrl"] ?? profile.websiteUrl ?? ""}
          maxLength={200}
          errors={
            error?.code === "invalid-input"
              ? error.fields.websiteUrl
              : undefined
          }
        />
        <FormStatus
          message={
            state.status === "saved" && !pending ? "We saved your profile." : undefined
          }
        />
        <Button type="submit" pending={pending}>
          Save profile
        </Button>
      </form>
      <p>
        <Link className="text-link" href="/profile">Go to my profile</Link>
      </p>
    </Card>
  );
}
