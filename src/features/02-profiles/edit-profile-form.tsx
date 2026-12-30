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
  "invalid-input": "Check the highlighted fields.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  "not-found": "We could not find your profile.",
  unavailable: "We could not save your profile. Try again in a moment.",
};

const fieldMessages: Readonly<Record<Exclude<ProfileField, "websiteUrl">, string>> = {
  displayName: "Enter a name of 1 to 80 characters, on one line.",
  bio: `Use at most 1000 characters. ${hiddenCharacterRule}`,
};

export function EditProfileForm({ profile }: { readonly profile: Profile }) {
  const { state, pending, form } = useFormAction(updateProfileAction, {
    status: "idle",
  });
  const error = state.status === "failed" ? state.error : undefined;
  const errorsFor = (field: keyof typeof fieldMessages) =>
    error?.code === "invalid-input" && error.fields[field]
      ? [fieldMessages[field]]
      : undefined;

  return (
    <Card title="Edit profile" titleAs="h1">
      <FormError message={error && formMessages[error.code]} />
      <form {...form} className="form">
        <TextField
          name="displayName"
          label="Display name"
          autoComplete="name"
          defaultValue={profile.displayName}
          maxLength={80}
          errors={errorsFor("displayName")}
          required
        />
        <TextAreaField
          name="bio"
          label="Bio"
          hint="Optional. Up to 1000 characters."
          defaultValue={profile.bio}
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
          defaultValue={profile.websiteUrl ?? ""}
          maxLength={200}
          errors={
            error?.code === "invalid-input"
              ? error.fields.websiteUrl
              : undefined
          }
        />
        <FormStatus
          message={
            state.status === "saved" && !pending ? "Profile saved." : undefined
          }
        />
        <Button type="submit" pending={pending}>
          Save profile
        </Button>
      </form>
      <p>
        <Link href="/profile">Back to my profile</Link>
      </p>
    </Card>
  );
}
