"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formText, typedText, type Typed } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import {
  isSignedOut,
  redirectScriptlessPost,
} from "../../shared/supabase/server";
import type { AddImageError } from "./images";
import { imageLimits } from "./schemas";
import { addImage, describeImage, removeImage } from "./server";

export type AddImageState =
  | { readonly status: "idle" }
  | { readonly status: "added" }
  | { readonly status: "failed"; readonly error: AddImageError["code"] };

export type RemoveImageState =
  | { readonly status: "idle" }
  | { readonly status: "failed"; readonly signedOut?: boolean };

export type DescribeImageState =
  | { readonly status: "idle" }
  | { readonly status: "saved"; readonly typed: Typed }
  | {
      readonly status: "failed";
      readonly error: "no-description" | "unauthenticated" | "unavailable";
      readonly typed?: Typed;
    };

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
  if (await isSignedOut()) {
    return { status: "failed", error: "unauthenticated" };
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
    return { status: "failed", error: "unauthenticated" };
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
  if (await isSignedOut()) {
    return { status: "failed", signedOut: true };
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
  const typed = typedText(formData, ["description"]);
  if (!readSupabaseConfig()) {
    return { status: "failed", error: "unavailable", typed };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: "unauthenticated", typed };
  }
  const result = await describeImage(
    formText(formData, "imageId"),
    formData.get("description"),
  );
  if (!result.ok && result.error.code === "unauthenticated") {
    await redirectScriptlessPost();
    return { status: "failed", error: "unauthenticated", typed };
  }
  revalidatePath(editPath);
  return result.ok
    ? { status: "saved", typed }
    : {
        status: "failed",
        typed,
        error:
          result.error.code === "no-description"
            ? "no-description"
            : "unavailable",
      };
}
