import { describe, expect, it } from "vitest";
import {
  requestPasswordResetWith,
  resendConfirmationWith,
  signInWith,
  signUpWith,
} from "../../src/features/01-accounts/auth";
import { freshEmail, password, visitor } from "./stack";

const captchaToken = "not a token that the check accepts";

describe("the security check", () => {
  it("is required by Auth on every protected request", async () => {
    const email = freshEmail();
    const bare = visitor().auth;
    const refused = await Promise.all([
      bare.signUp({ email, password }),
      bare.signInWithPassword({ email, password }),
      bare.resetPasswordForEmail(email),
      bare.resend({ type: "signup", email }),
    ]);
    expect(refused.map(({ error }) => error?.code)).toEqual(
      Array(4).fill("captcha_failed"),
    );
  });

  it("reports a token that does not pass, and never says sent", async () => {
    const email = freshEmail();
    const input = { email, password, confirmedAdult: true, captchaToken };
    for (const request of [
      signUpWith,
      signInWith,
      requestPasswordResetWith,
      resendConfirmationWith,
    ]) {
      expect(await request(visitor(), input)).toEqual({
        ok: false,
        error: { code: "captcha-failed" },
      });
    }
  });
});
