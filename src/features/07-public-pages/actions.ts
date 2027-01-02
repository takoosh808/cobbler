"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { formText } from "../../shared/form-data";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { SavePageError } from "./owning";
import { savePage, setPageVisibility } from "./server";

export type SavePageState =
  | { readonly status: "idle" }
  | { readonly status: "saved" }
  | { readonly status: "failed"; readonly error: SavePageError };

export type VisibilityState =
  | { readonly status: "idle" }
  | { readonly status: "failed" };

const editPath = "/profile/public-page";

export async function savePageAction(
  _previous: SavePageState,
  formData: FormData,
): Promise<SavePageState> {
  if (!readSupabaseConfig()) {
    return { status: "failed", error: { code: "unavailable" } };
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
    return { status: "saved" };
  }
  if (result.error.code === "unauthenticated") {
    redirect("/sign-in");
  }
  return { status: "failed", error: result.error };
}

export async function setVisibilityAction(
  _previous: VisibilityState,
  formData: FormData,
): Promise<VisibilityState> {
  const wanted = z.stringbool().safeParse(formText(formData, "isPublic"));
  if (!readSupabaseConfig() || !wanted.success) {
    return { status: "failed" };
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
