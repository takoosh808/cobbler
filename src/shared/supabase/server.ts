import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Database } from "../database.types";
import { withDeadline } from "../deadline";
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
  return sessionClient(false);
}

export async function isSignedOut(): Promise<boolean> {
  if (!readSupabaseConfig()) {
    return false;
  }
  const user = await withDeadline(
    findUserId(await sessionClient(await sentByScript())),
  );
  if (!user.ok || user.value !== null) {
    return false;
  }
  await redirectScriptlessPost();
  return true;
}

export async function redirectScriptlessPost(): Promise<void> {
  if (!(await sentByScript())) {
    redirect("/sign-in");
  }
}

async function sentByScript(): Promise<boolean> {
  return (await headers()).has("next-action");
}

async function sessionClient(keepEndedSession: boolean): Promise<Client> {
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
        if (keepEndedSession && updates.every(({ value }) => value === "")) {
          return;
        }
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

export async function createAddressLimiter(): Promise<{
  readonly client: Client;
  readonly address: string;
} | null> {
  const address = trustedClientIp(await headers());
  const client = createServiceClient();
  if (!client || !address) {
    return null;
  }
  return {
    client,
    address,
  };
}

export function createServiceClient(): Client | null {
  const config = readSupabaseConfig();
  return config?.secretKey
    ? createClient<Database>(config.url, config.secretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: createSupabaseFetch(config, null) },
        db: { retry: false },
      })
    : null;
}

export const requestClient = cache(createSessionClient);

export const requestUserId = cache(findUserId);

function isReadonlyCookieError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.startsWith("Cookies can only be modified")
  );
}
