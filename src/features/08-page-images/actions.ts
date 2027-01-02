"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { AddImageError } from "./images";
import { imageLimits } from "./schemas";
import { addImage, removeImage } from "./server";

export type AddImageState =
  | { readonly status: "idle" }
  | { readonly status: "added" }
  | { readonly status: "failed"; readonly error: AddImageError["code"] };

export type RemoveImageState =
  | { readonly status: "idle" }
  | { readonly status: "failed" };

const editPath = "/profile/public-page";

export async function addImageAction(
  kind: unknown,
  formData: FormData,
): Promise<AddImageState> {
  const file = formData.get("image");
  if (!readSupabaseConfig()) {
    return { status: "failed", error: "unavailable" };
  }
  if (!(file instanceof File)) {
    return { status: "failed", error: "wrong-type" };
  }
  if (file.size > imageLimits.bytes) {
    return { status: "failed", error: "too-large" };
  }
  const result = await addImage(kind, new Uint8Array(await file.arrayBuffer()));
  if (!result.ok && result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  revalidatePath(editPath);
  return result.ok
    ? { status: "added" }
    : { status: "failed", error: result.error.code };
}

export async function removeImageAction(
  _previous: RemoveImageState,
  formData: FormData,
): Promise<RemoveImageState> {
  if (!readSupabaseConfig()) {
    return { status: "failed" };
  }
  const result = await removeImage(formText(formData, "imageId"));
  if (!result.ok && result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  revalidatePath(editPath);
  return result.ok || result.error.code === "not-found"
    ? { status: "idle" }
    : { status: "failed" };
}
