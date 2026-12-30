import type { SupabaseConfig } from "./config";

export const requestTimeoutMs = 5000;

const limitedByAddress = ["signup", "token", "recover", "resend", "verify"];

export function createSupabaseFetch(
  config: SupabaseConfig,
  clientIp: string | null,
  timeoutMs: number = requestTimeoutMs,
  send: typeof fetch = fetch,
): typeof fetch {
  const limitedUrls = new Set(
    limitedByAddress.map(
      (name) => new URL(`/auth/v1/${name}`, config.url).href,
    ),
  );
  return (input, init) => {
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal
      ? AbortSignal.any([init.signal, timeout])
      : timeout;
    const url = new URL(input instanceof Request ? input.url : input);
    url.search = "";
    if (!config.secretKey || !clientIp || !limitedUrls.has(url.href)) {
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
