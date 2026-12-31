import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import config from "../next.config";
import {
  requestPasswordResetWith,
  resendConfirmationWith,
  signUpWith,
} from "../src/features/01-accounts/auth";
import { isRecentEmailProof } from "../src/features/01-accounts/proof";
import type { Database } from "../src/shared/database.types";

const offline = createClient<Database>("http://127.0.0.1:1", "k", {
  auth: { persistSession: false, autoRefreshToken: false },
});

describe("email proof", () => {
  const now = 1_000_000;
  const aged = (seconds: number, method = "otp") =>
    isRecentEmailProof([{ method, timestamp: now - seconds }], now);

  it("counts an email link for 15 minutes only", () => {
    expect(aged(15 * 60)).toBe(true);
    expect(aged(15 * 60 + 1)).toBe(false);
    expect(aged(0, "password")).toBe(false);
  });
});

describe("requests that could reveal an address", () => {
  it("take at least a second, however fast the answer", async () => {
    const input = {
      email: "a@example.com",
      confirmedAdult: true,
      captchaToken: "token",
    };
    const started = performance.now();
    const times = await Promise.all(
      [signUpWith, requestPasswordResetWith, resendConfirmationWith].map(
        async (request) => {
          await request(offline, input);
          return performance.now() - started;
        },
      ),
    );
    expect(Math.min(...times)).toBeGreaterThan(990);
  });
});

describe("security headers", () => {
  it("are sent for every path", async () => {
    const rules = (await config.headers?.()) ?? [];
    expect(rules.map(({ source }) => source)).toEqual(["/:path*"]);
    const headers = Object.fromEntries(
      (rules[0]?.headers ?? []).map(({ key, value }) => [key, value]),
    );
    expect(headers).toMatchObject({
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    });
    const policy = headers["Content-Security-Policy"]?.split("; ") ?? [];
    expect(policy).toEqual(
      expect.arrayContaining([
        "frame-ancestors 'none'",
        "frame-src https://challenges.cloudflare.com",
        "connect-src 'self'",
      ]),
    );
  });
});
