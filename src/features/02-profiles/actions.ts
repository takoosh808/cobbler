"use server";

import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { UpdateProfileError } from "./profiles";
import { updateOwnProfile } from "./server";

export type EditProfileState =
  | { readonly status: "idle" }
  | { readonly status: "saved" }
  | { readonly status: "failed"; readonly error: UpdateProfileError };

export async function updateProfileAction(
  _previous: EditProfileState,
  formData: FormData,
): Promise<EditProfileState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
  }
  const result = await updateOwnProfile({
    displayName: formText(formData, "displayName"),
    bio: formText(formData, "bio"),
    websiteUrl: formText(formData, "websiteUrl"),
  });
  if (result.ok) {
    return { status: "saved" };
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  return { status: "failed", error: result.error };
}
