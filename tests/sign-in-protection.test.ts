import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createScriptLoader } from "../src/features/01-accounts/script-loader";
import type { Database } from "../src/shared/database.types";
import { withinAddressLimit } from "../src/features/01-accounts/address-limit";

describe("the security check script", () => {
  it("loads again after an error, an empty body or no answer", async () => {
    vi.useFakeTimers();
    let api: string | undefined;
    const removed = vi.fn();
    const answers = ["error", "empty", "silent", "ready"];
    const load = createScriptLoader(
      (handlers) => {
        const answer = answers.shift();
        if (answer === "error") {
          queueMicrotask(handlers.error);
        }
        if (answer === "empty" || answer === "ready") {
          queueMicrotask(() => {
            api = answer === "ready" ? "api" : undefined;
            handlers.load();
          });
        }
        return removed;
      },
      () => api,
      1000,
    );
    expect(await load()).toBeNull();
    expect(await load()).toBeNull();
    const silent = load();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await silent).toBeNull();
    expect(await load()).toBe("api");
    expect(removed).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });
});

describe("the address limit", () => {
  const limiter = (status: number, body: string) => ({
    address: "203.0.113.7",
    client: createClient<Database>("http://127.0.0.1:1", "k", {
      auth: { persistSession: false, autoRefreshToken: false },
      db: { retry: false },
      global: {
        fetch: () => Promise.resolve(new Response(body, { status })),
      },
    }),
  });

  it("sends nothing to Auth when it refuses or fails", async () => {
    const request = vi.fn(() => Promise.resolve({ ok: true, value: null } as const));
    expect(
      await withinAddressLimit(limiter(200, "false"), "email", request),
    ).toEqual({ ok: false, error: { code: "rate-limited" } });
    expect(
      await withinAddressLimit(limiter(500, "{}"), "email", request),
    ).toEqual({ ok: false, error: { code: "unavailable" } });
    expect(request).not.toHaveBeenCalled();
  });
});
