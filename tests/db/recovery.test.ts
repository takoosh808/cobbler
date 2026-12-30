import { describe, expect, it } from "vitest";
import {
  completePasswordResetWith,
  confirmEmailLinkWith,
  currentAccountWith,
  requestPasswordResetWith,
  resendConfirmationWith,
  signInWith,
  signUpWith,
} from "../../src/features/01-accounts/auth";
import { createSupabaseFetch } from "../../src/shared/supabase/fetch";
import {
  emailLink,
  freshEmail,
  mailCount,
  member,
  password,
  stackConfig,
  visitor,
} from "./stack";

const sent = { ok: true, value: null };
const replacement = "a different long phrase";

const forwarded = createSupabaseFetch(stackConfig, "203.0.113.7");

describe("password recovery with a secret key and forwarded address", () => {
  const send = forwarded;

  it("resets the password and ends other sessions", async () => {
    const { email, client: other } = await member("developer", send);

    expect(await requestPasswordResetWith(visitor(send), { email })).toEqual(
      sent,
    );
    const link = await emailLink(email, "recovery");
    expect(link.path).toBe("/auth/confirm");

    const client = visitor(send);
    expect(await confirmEmailLinkWith(client, link.params)).toEqual({
      ok: true,
      value: { type: "recovery" },
    });
    expect(
      await completePasswordResetWith(client, { password }),
    ).toMatchObject({ error: { code: "same-password" } });
    expect(
      await completePasswordResetWith(client, { password: replacement }),
    ).toEqual(sent);
    expect(await currentAccountWith(client)).toMatchObject({
      value: { role: "developer" },
    });

    expect((await other.auth.refreshSession()).error).not.toBeNull();
    expect(await signInWith(visitor(send), { email, password })).toMatchObject({
      error: { code: "invalid-credentials" },
    });
    expect(
      await signInWith(visitor(send), { email, password: replacement }),
    ).toEqual(sent);
  });
});

describe("password reset protection", () => {
  it("needs a session from an email link", async () => {
    const input = { password: replacement };
    const required = { ok: false, error: { code: "recovery-required" } };
    expect(await completePasswordResetWith(visitor(), input)).toEqual(required);

    const { email } = await member("business");
    const client = visitor();
    await signInWith(client, { email, password });
    expect(await completePasswordResetWith(client, input)).toEqual(required);
  });

});

async function unconfirmed() {
  const email = freshEmail();
  await signUpWith(visitor(), {
    email,
    password,
    role: "developer",
    displayName: "Sam",
    confirmedAdult: true,
  });
  await emailLink(email, "email");
  return email;
}

describe.each([
  ["reset requests", requestPasswordResetWith],
  ["confirmation resends", resendConfirmationWith],
])("%s", (_name, request) => {
  it("answer the same for every address", async () => {
    const { email: confirmed } = await member("developer");
    const pending = await unconfirmed();
    const unknown = freshEmail();
    for (const email of [confirmed, pending, unknown]) {
      expect(await request(visitor(), { email })).toEqual(sent);
      expect(await request(visitor(), { email })).toEqual(sent);
    }
    expect(await mailCount(unknown)).toBe(0);
  });

});

describe("resending a confirmation", () => {
  it("sends a new working link", async () => {
    const email = await unconfirmed();
    await expect
      .poll(
        async () => {
          expect(await resendConfirmationWith(visitor(), { email })).toEqual(
            sent,
          );
          return mailCount(email);
        },
        { interval: 250, timeout: 10_000 },
      )
      .toBe(2);
  });
});

describe("repeating a signup", () => {
  it("looks like a new signup", async () => {
    const email = await unconfirmed();
    const input = {
      email,
      password,
      role: "developer",
      displayName: "Sam",
      confirmedAdult: true,
    };
    const expected = { ok: true, value: { status: "confirm-email" } };
    expect(await signUpWith(visitor(), input)).toEqual(expected);
    expect(await signUpWith(visitor(), input)).toEqual(expected);
  });
});

describe("email links", () => {
  it("rejects a token the server does not know", async () => {
    expect(
      await confirmEmailLinkWith(visitor(), {
        token_hash: "nope",
        type: "email",
      }),
    ).toEqual({ ok: false, error: { code: "invalid-link" } });
  });
});
