import type { SupabaseConfig } from "./config";

export const requestTimeoutMs = 5000;

function needsNoCaptcha(url: URL, base: string): boolean {
  const { origin, pathname, searchParams } = url;
  const path = `${origin}${pathname}`;
  if (path === new URL("/auth/v1/verify", base).href) {
    return true;
  }
  return (
    path === new URL("/auth/v1/token", base).href &&
    searchParams.getAll("grant_type").join() === "refresh_token"
  );
}

export function createSupabaseFetch(
  config: SupabaseConfig,
  clientIp: string | null,
  timeoutMs: number = requestTimeoutMs,
  send: typeof fetch = fetch,
): typeof fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal
      ? AbortSignal.any([init.signal, timeout])
      : timeout;
    const url = new URL(input instanceof Request ? input.url : input);
    if (!config.secretKey || !clientIp || !needsNoCaptcha(url, config.url)) {
      return send(input, { ...init, signal });
    }
    const headers = new Headers(init?.headers);
    const authorization = headers.get("authorization");
    if (
      authorization === null ||
      authorization === `Bearer ${config.publishableKey}`
    ) {
      headers.set("authorization", `Bearer ${config.secretKey}`);
    }
    headers.set("apikey", config.secretKey);
    headers.set("sb-forwarded-for", clientIp);
    return send(input, { ...init, headers, signal, redirect: "error" });
  };
}
