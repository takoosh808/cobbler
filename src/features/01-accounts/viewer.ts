import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { readSupabaseConfig } from "../../shared/supabase/config";
import type { CurrentAccount } from "./auth";
import { getCurrentAccount } from "./server";

export type Viewer =
  | { readonly state: "unconfigured" }
  | { readonly state: "unavailable" }
  | CurrentAccount;

export const getViewer = cache(async (): Promise<Viewer> => {
  await connection();
  if (!readSupabaseConfig()) {
    return { state: "unconfigured" };
  }
  const current = await getCurrentAccount();
  return current.ok ? current.value : { state: "unavailable" };
});
