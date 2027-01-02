"use server";

import { formText, typedText, type Typed } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import {
  isSignedOut,
  redirectScriptlessPost,
} from "../../shared/supabase/server";
import type { UpdateProfileError } from "./profiles";
import { updateOwnProfile } from "./server";

export type EditProfileState =
  | { readonly status: "idle" }
  | { readonly status: "saved"; readonly typed: Typed }
  | {
      readonly status: "failed";
      readonly error: UpdateProfileError;
      readonly typed?: Typed;
    };

export async function updateProfileAction(
  _previous: EditProfileState,
  formData: FormData,
): Promise<EditProfileState> {
  const typed = typedText(formData, ["displayName", "bio", "websiteUrl"]);
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" }, typed };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" }, typed };
  }
  const result = await updateOwnProfile({
    displayName: formText(formData, "displayName"),
    bio: formText(formData, "bio"),
    websiteUrl: formText(formData, "websiteUrl"),
  });
  if (result.ok) {
    return { status: "saved", typed };
  }
  if (result.error.code === "unauthenticated") {
    await redirectScriptlessPost();
  }
  return { status: "failed", error: result.error, typed };
}
