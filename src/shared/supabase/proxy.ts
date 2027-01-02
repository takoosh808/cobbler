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

function isDecodable(path: string): boolean {
  try {
    decodeURIComponent(path);
    return true;
  } catch {
    return false;
  }
}

function forward(request: NextRequest): NextResponse {
  if (isDecodable(request.nextUrl.pathname)) {
    return NextResponse.next({ request });
  }
  const missing = request.nextUrl.clone();
  missing.pathname = "/not-found";
  return NextResponse.rewrite(missing, { request });
}

export async function refreshSession(
  request: NextRequest,
): Promise<NextResponse> {
  let response = forward(request);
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
          response = forward(request);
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
