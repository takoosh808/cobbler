"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { formText, typedText, type Typed } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import {
  isSignedOut,
  redirectScriptlessPost,
} from "../../shared/supabase/server";
import type { SavePageError } from "./owning";
import { savePage, setPageVisibility } from "./server";

export type SavePageState =
  | { readonly status: "idle" }
  | { readonly status: "saved"; readonly typed: Typed }
  | {
      readonly status: "failed";
      readonly error: SavePageError;
      readonly typed?: Typed;
    };

export type VisibilityState =
  | { readonly status: "idle" }
  | { readonly status: "failed"; readonly signedOut?: boolean };

const editPath = "/profile/public-page";

const pageFieldNames = [
  "trade",
  "story",
  "goods",
  "address",
  "openingHours",
  "about",
  "startPriceUsd",
];

export async function savePageAction(
  _previous: SavePageState,
  formData: FormData,
): Promise<SavePageState> {
  const typed = typedText(formData, pageFieldNames);
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" }, typed };
  }
  if (await isSignedOut()) {
    return { status: "failed", error: { code: "unauthenticated" }, typed };
  }
  const result = await savePage({
    trade: formText(formData, "trade"),
    story: formText(formData, "story"),
    goods: formText(formData, "goods"),
    address: formText(formData, "address"),
    openingHours: formText(formData, "openingHours"),
    about: formText(formData, "about"),
    startPriceUsd: formText(formData, "startPriceUsd"),
  });
  if (result.ok) {
    revalidatePath(editPath);
    return { status: "saved", typed };
  }
  if (result.error.code === "unauthenticated") {
    await redirectScriptlessPost();
  }
  return { status: "failed", error: result.error, typed };
}

export async function setVisibilityAction(
  _previous: VisibilityState,
  formData: FormData,
): Promise<VisibilityState> {
  const wanted = z.stringbool().safeParse(formText(formData, "isPublic"));
  if (!readSupabaseConfig() || !wanted.success) {
    return { status: "failed" };
  }
  if (await isSignedOut()) {
    return { status: "failed", signedOut: true };
  }
  const result = await setPageVisibility(wanted.data);
  if (result.ok) {
    revalidatePath(editPath);
    return { status: "idle" };
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  return { status: "failed" };
}
