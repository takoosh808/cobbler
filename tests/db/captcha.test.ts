import { describe, expect, it } from "vitest";
import { freshEmail, password, visitor } from "./stack";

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
});
