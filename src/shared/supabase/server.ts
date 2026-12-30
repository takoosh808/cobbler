import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import type { Database } from "../database.types";
import type { Client } from "./client";
import {
  configProblem,
  readSupabaseConfig,
  sessionCookieOptions,
  trustedClientIp,
} from "./config";
import { createSupabaseFetch } from "./fetch";
import { findUserId } from "./user";

export async function createSessionClient(): Promise<Client> {
  const store = await cookies();
  const config = readSupabaseConfig();
  if (!config) {
    throw new Error(configProblem);
  }
  const clientIp = trustedClientIp(await headers());
  return createServerClient<Database>(config.url, config.publishableKey, {
    cookieOptions: sessionCookieOptions,
    global: { fetch: createSupabaseFetch(config, clientIp) },
    db: { retry: false },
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

export const requestClient = cache(createSessionClient);

export const requestUserId = cache(findUserId);

function isReadonlyCookieError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.startsWith("Cookies can only be modified")
  );
}
