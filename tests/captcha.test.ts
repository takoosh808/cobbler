import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  requestPasswordResetWith,
  resendConfirmationWith,
  signInWith,
  signUpWith,
} from "../src/features/01-accounts/auth";
import { readCaptchaSiteKey } from "../src/features/01-accounts/captcha";
import type { Database } from "../src/shared/database.types";

function answering(status: number, code: string, message: string) {
  const body = JSON.stringify({ code: status, error_code: code, msg: message });
  return createClient<Database>("http://127.0.0.1:1", "k", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: () => Promise.resolve(new Response(body, { status })),
    },
  });
}

const requests = [
  signUpWith,
  signInWith,
  requestPasswordResetWith,
  resendConfirmationWith,
];

describe("the security check", () => {
  it("has no site key unless one is set", () => {
    expect(readCaptchaSiteKey({})).toBeNull();
    expect(readCaptchaSiteKey({ TURNSTILE_SITE_KEY: " " })).toBeNull();
    expect(readCaptchaSiteKey({ TURNSTILE_SITE_KEY: "key" })).toBe("key");
  });

  it("sends nothing to Auth without a token", async () => {
    const send = vi.fn<typeof fetch>();
    const client = createClient<Database>("http://127.0.0.1:1", "k", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: send },
    });
    const input = {
      email: "a@example.com",
      password: "password",
      confirmedAdult: true,
    };
    for (const request of [signUpWith, signInWith]) {
      expect(await request(client, input)).toEqual({
        ok: false,
        error: { code: "captcha-failed" },
      });
    }
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    [
      400,
      "captcha_failed",
      "captcha protection: request disallowed",
      "captcha-failed",
    ],
    [
      500,
      "unexpected_failure",
      "captcha verification process failed",
      "unavailable",
    ],
  ])("reads an Auth %s %s answer, never as sent", async (...answer) => {
    const [status, code, message, expected] = answer;
    const input = {
      email: "a@example.com",
      password: "password",
      confirmedAdult: true,
      captchaToken: "token",
    };
    const results = await Promise.all(
      requests.map((request) =>
        request(answering(status, code, message), input),
      ),
    );
    expect(results).toEqual(
      Array(requests.length).fill({ ok: false, error: { code: expected } }),
    );
  });
});
