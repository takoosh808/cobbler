import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { withDeadline } from "../deadline";
import { succeed } from "../index";
import type { Database } from "../database.types";
import {
  readSupabaseConfig,
  sessionCookieOptions,
  trustedClientIp,
} from "./config";
import { createSupabaseFetch, requestTimeoutMs } from "./fetch";

export async function refreshSession(
  request: NextRequest,
): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const config = readSupabaseConfig();
  const hasSession = request.cookies
    .getAll()
    .some(({ name }) => name.startsWith("sb-") && name.includes("-auth-token"));
  if (!config || !hasSession) {
    return response;
  }
  const client = createServerClient<Database>(
    config.url,
    config.publishableKey,
    {
      cookieOptions: sessionCookieOptions,
      global: {
        fetch: createSupabaseFetch(config, trustedClientIp(request.headers)),
      },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (updates, headers) => {
          if (
            request.headers.has("next-action") &&
            updates.every(({ value }) => value === "")
          ) {
            return;
          }
          for (const { name, value } of updates) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of updates) {
            response.cookies.set(name, value, options);
          }
          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    },
  );
  await withDeadline(
    client.auth.getClaims().then(() => succeed(null)),
    requestTimeoutMs,
  );
  return response;
}
