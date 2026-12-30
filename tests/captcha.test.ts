import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  signInWith,
  signUpWith,
} from "../src/features/01-accounts/auth";
import { readCaptchaSiteKey } from "../src/features/01-accounts/captcha";
import type { Database } from "../src/shared/database.types";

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
});
