import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "../database.types";
import type { Client } from "./client";
import { readSupabaseConfig, sessionCookieOptions } from "./config";

export async function createSessionClient(): Promise<Client> {
  const store = await cookies();
  const config = readSupabaseConfig();
  if (!config) {
    throw new Error(
      "Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to valid values.",
    );
  }
  return createServerClient<Database>(config.url, config.publishableKey, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (updates) => {
        try {
          for (const { name, value, options } of updates) {
            store.set(name, value, options);
          }
        } catch (error) {
          if (!isReadonlyCookieError(error)) {
            throw error;
          }
        }
      },
    },
  });
}

function isReadonlyCookieError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.startsWith("Cookies can only be modified")
  );
}
