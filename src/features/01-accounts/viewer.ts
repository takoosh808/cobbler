import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { Account } from "./auth";
import { getCurrentAccount } from "./server";

export type Viewer =
  | { readonly state: "unconfigured" }
  | { readonly state: "unavailable" }
  | { readonly state: "visitor" }
  | { readonly state: "member"; readonly account: Account };

export const getViewer = cache(async (): Promise<Viewer> => {
  await connection();
  if (!readSupabaseConfig()) {
    return { state: "unconfigured" };
  }
  const current = await getCurrentAccount();
  if (!current.ok) {
    return { state: "unavailable" };
  }
  return current.value
    ? { state: "member", account: current.value }
    : { state: "visitor" };
});
