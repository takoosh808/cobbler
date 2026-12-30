import { describe, expect, it } from "vitest";
import {
  confirmEmailLinkWith,
  currentAccountWith,
  signInWith,
  signOutWith,
  signUpWith,
} from "../../src/features/01-accounts/auth";
import { roles } from "../../src/features/01-accounts/schemas";
import {
  administrator,
  emailLink,
  freshEmail,
  password,
  visitor,
} from "./stack";

describe.each(roles)("%s account", (role) => {
  it("signs up, confirms, signs out and signs in", async () => {
    const client = visitor();
    const email = freshEmail();
    const input = {
      email,
      password,
      role,
      displayName: "  Sam  ",
      confirmedAdult: "on",
    };
    const confirmEmail = { ok: true, value: { status: "confirm-email" } };

    expect(await signUpWith(client, input)).toEqual(confirmEmail);
    expect(await signInWith(client, { email, password })).toEqual({
      ok: false,
      error: { code: "email-not-confirmed" },
    });

    const link = await emailLink(email, "email");
    expect(link.path).toBe("/auth/confirm");
    expect(await confirmEmailLinkWith(client, link.params)).toEqual({
      ok: true,
      value: { type: "email" },
    });
    expect(await confirmEmailLinkWith(visitor(), link.params)).toEqual({
      ok: false,
      error: { code: "invalid-link" },
    });
    expect(await currentAccountWith(client)).toMatchObject({
      ok: true,
      value: { role, confirmedAdult: true },
    });

    expect(await signOutWith(client)).toEqual({ ok: true, value: null });
    expect(await currentAccountWith(client)).toEqual({
      ok: true,
      value: null,
    });

    expect(await signInWith(client, { email, password })).toEqual({
      ok: true,
      value: null,
    });
    expect(await currentAccountWith(client)).toMatchObject({
      ok: true,
      value: { role },
    });

    expect(await signUpWith(visitor(), input)).toEqual(confirmEmail);
    expect(
      await signInWith(visitor(), { email, password: "wrong password" }),
    ).toEqual({ ok: false, error: { code: "invalid-credentials" } });
  });
});

const profile = { role: "developer", display_name: "Sam" };

describe("age confirmation in the database", () => {
  it.each([
    ["no confirmation", profile],
    ["a false confirmation", { ...profile, confirmed_adult: false }],
    ["a text confirmation", { ...profile, confirmed_adult: "true" }],
  ])("rejects a direct signup with %s", async (_name, data) => {
    const email = freshEmail();
    const direct = await visitor().auth.signUp({
      email,
      password,
      options: { data },
    });
    expect(direct.error).not.toBeNull();
    expect(direct.data.session).toBeNull();

    const signIn = await visitor().auth.signInWithPassword({ email, password });
    expect(signIn.error?.code).toBe("invalid_credentials");
  });

  it("also applies to users created by an administrator", async () => {
    const created = await administrator().auth.admin.createUser({
      email: freshEmail(),
      password,
      email_confirm: true,
      user_metadata: profile,
    });
    expect(created.error).not.toBeNull();
  });

  it.each([
    ["an unknown role", { role: "admin", display_name: "Sam" }],
    ["no role", { display_name: "Sam" }],
    ["a number as name", { role: "developer", display_name: 5 }],
  ])("rejects a confirmed signup with %s", async (_name, data) => {
    const direct = await visitor().auth.signUp({
      email: freshEmail(),
      password,
      options: { data: { ...data, confirmed_adult: true } },
    });
    expect(direct.error).not.toBeNull();
  });

  it("rejects anonymous users", async () => {
    const anonymous = await visitor().auth.signInAnonymously({
      options: { data: { ...profile, confirmed_adult: true } },
    });
    expect(anonymous.error).not.toBeNull();
  });
});
