import { createServer, type Server } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { signInWith } from "../src/features/01-accounts/auth";
import { withDeadline } from "../src/shared/deadline";
import type { Database } from "../src/shared/database.types";
import {
  readSupabaseConfig,
  trustedClientIp,
} from "../src/shared/supabase/config";
import { createSupabaseFetch } from "../src/shared/supabase/fetch";

const config = {
  url: "https://project.supabase.co",
  publishableKey: "sb_publishable_x",
  secretKey: "sb_secret_x",
};

async function sentHeaders(
  path: string,
  clientIp: string | null,
  authorization = `Bearer ${config.publishableKey}`,
  secretKey: string | null = config.secretKey,
) {
  const send = vi.fn<typeof fetch>(() => Promise.resolve(new Response()));
  const wrapped = createSupabaseFetch(
    { ...config, secretKey },
    clientIp,
    1000,
    send,
  );
  await wrapped(`${config.url}${path}`, {
    headers: { apikey: config.publishableKey, authorization },
  });
  return Object.fromEntries(new Headers(send.mock.calls[0]?.[1]?.headers));
}

const unchanged = {
  apikey: config.publishableKey,
  authorization: `Bearer ${config.publishableKey}`,
};

describe("end user address forwarding", () => {
  it.each(["verify", "token?grant_type=refresh_token"])(
    "forwards the address to %s",
    async (path) => {
      expect(await sentHeaders(`/auth/v1/${path}`, "203.0.113.7")).toEqual({
        apikey: config.secretKey,
        authorization: `Bearer ${config.secretKey}`,
        "sb-forwarded-for": "203.0.113.7",
      });
    },
  );

  it.each([
    "/auth/v1/signup",
    "/auth/v1/token?grant_type=password",
    "/auth/v1/token?grant_type=refresh_token&grant_type=password",
    "/auth/v1/recover",
    "/auth/v1/resend",
    "/rest/v1/profiles",
    "/auth/v1/user",
    "/auth/v1/token/../admin/users",
    "/rest/v1/rpc/token",
  ])("never sends the secret key to %s", async (path) => {
    expect(await sentHeaders(path, "203.0.113.7")).toEqual(unchanged);
  });

  it("keeps a user token", async () => {
    expect(
      await sentHeaders("/auth/v1/verify", "203.0.113.7", "Bearer user-token"),
    ).toMatchObject({ authorization: "Bearer user-token" });
  });

  it("does nothing without an address or a secret key", async () => {
    expect(await sentHeaders("/auth/v1/verify", null)).toEqual(unchanged);
    expect(
      await sentHeaders("/auth/v1/verify", "203.0.113.7", undefined, null),
    ).toEqual(unchanged);
  });

  it.each([
    [{ VERCEL: "1" }, "203.0.113.7", "203.0.113.7"],
    [{ VERCEL: "1" }, "2001:db8::1, 10.0.0.1", "2001:db8::1"],
    [{ VERCEL: "1" }, "not-an-address", null],
    [{}, "203.0.113.7", null],
  ])("trusts %j with %j as %j", (environment, value, expected) => {
    const headers = new Headers({ "x-vercel-forwarded-for": value });
    expect(trustedClientIp(headers, environment)).toBe(expected);
  });

  it("ignores headers a visitor can set", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.7" });
    expect(trustedClientIp(headers, { VERCEL: "1" })).toBeNull();
  });
});

describe("configuration", () => {
  const local = {
    SUPABASE_URL: "http://127.0.0.1:54321",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
  };

  it("treats the secret key as optional outside production", () => {
    expect(readSupabaseConfig(local)).toMatchObject({ secretKey: null });
    expect(
      readSupabaseConfig({ ...local, VERCEL_ENV: "preview" }),
    ).not.toBeNull();
  });

  it("requires a secret key in production", () => {
    const production = { ...local, VERCEL_ENV: "production" };
    expect(readSupabaseConfig(production)).toBeNull();
    expect(
      readSupabaseConfig({ ...production, SUPABASE_SECRET_KEY: "" }),
    ).toBeNull();
    expect(
      readSupabaseConfig({
        ...production,
        SUPABASE_SECRET_KEY: "sb_secret_x",
      }),
    ).toMatchObject({ secretKey: "sb_secret_x" });
  });

  it("rejects a key that is not a secret key", () => {
    expect(
      readSupabaseConfig({ ...local, SUPABASE_SECRET_KEY: "eyJ.legacy" }),
    ).toBeNull();
  });
});

describe("timeouts", () => {
  let server: Server;
  let url: string;

  beforeAll(async () => {
    server = createServer(() => undefined);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    const port = typeof address === "object" ? address?.port : undefined;
    url = `http://127.0.0.1:${String(port)}`;
  });

  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  function hungClient() {
    const send = createSupabaseFetch(
      { url, publishableKey: "k", secretKey: null },
      null,
      100,
    );
    return createClient<Database>(url, "k", {
      auth: { persistSession: false, autoRefreshToken: false },
      db: { retry: false },
      global: { fetch: send },
    });
  }

  it("end a hung database call", async () => {
    const { error } = await hungClient().from("profiles").select("id");
    expect(error?.message).toContain("Timeout");
  });

  it("end a hung auth call", async () => {
    expect(
      await signInWith(hungClient(), {
        email: "a@example.com",
        password: "password",
        captchaToken: "token",
      }),
    ).toEqual({ ok: false, error: { code: "unavailable" } });
  });

  it("bound a whole operation", async () => {
    const never = new Promise<never>(() => undefined);
    expect(await withDeadline(never, 50)).toEqual({
      ok: false,
      error: { code: "unavailable" },
    });
  });
});
