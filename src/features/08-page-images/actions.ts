"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { AddImageError } from "./images";
import { imageLimits } from "./schemas";
import { addImage, describeImage, removeImage } from "./server";

export type AddImageState =
  | { readonly status: "idle" }
  | { readonly status: "added" }
  | { readonly status: "failed"; readonly error: AddImageError["code"] };

export type RemoveImageState =
  | { readonly status: "idle" }
  | { readonly status: "failed" };

export type DescribeImageState =
  | { readonly status: "idle" }
  | { readonly status: "saved" }
  | { readonly status: "failed"; readonly error: "no-description" | "unavailable" };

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
  const result = await addImage(
    kind,
    new Uint8Array(await file.arrayBuffer()),
    formData.get("description") ?? undefined,
  );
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

export async function describeImageAction(
  _previous: DescribeImageState,
  formData: FormData,
): Promise<DescribeImageState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: "unavailable" };
  }
  const result = await describeImage(
    formText(formData, "imageId"),
    formData.get("description"),
  );
  if (!result.ok && result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  revalidatePath(editPath);
  return result.ok
    ? { status: "saved" }
    : {
        status: "failed",
        error:
          result.error.code === "no-description"
            ? "no-description"
            : "unavailable",
      };
}
