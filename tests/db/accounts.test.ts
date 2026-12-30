import { describe, expect, it } from "vitest";
import {
  currentAccountWith,
  signInWith,
  signOutWith,
  signUpWith,
} from "../../src/features/01-accounts/auth";
import { roles } from "../../src/features/01-accounts/schemas";
import { administrator, freshEmail, password, visitor } from "./stack";

describe.each(roles)("%s account", (role) => {
  it("signs up, signs out and signs in", async () => {
    const client = visitor();
    const email = freshEmail();
    const input = {
      email,
      password,
      role,
      displayName: "  Sam  ",
      confirmedAdult: "on",
    };

    expect(await signUpWith(client, input)).toEqual({
      ok: true,
      value: { status: "signed-in" },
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

    expect(await signUpWith(visitor(), input)).toEqual({
      ok: false,
      error: { code: "email-taken" },
    });
    expect(
      await signInWith(visitor(), { email, password: "wrong password" }),
    ).toEqual({ ok: false, error: { code: "invalid-credentials" } });
  });
});

const profile = { role: "developer", display_name: "Sam" };

describe("age confirmation in the database", () => {
  it.each([
    ["no metadata", {}],
    ["no confirmation", profile],
    ["a false confirmation", { ...profile, confirmed_adult: false }],
    ["a text confirmation", { ...profile, confirmed_adult: "true" }],
    ["a null confirmation", { ...profile, confirmed_adult: null }],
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
    ["no name", { role: "developer" }],
    ["a blank name", { role: "developer", display_name: " " }],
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

describe("input validation", () => {
  it("requires the age confirmation before calling the server", async () => {
    const result = await signUpWith(visitor(), {
      email: freshEmail(),
      password,
      role: "developer",
      displayName: "Sam",
    });
    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "invalid-input",
        fields: {
          confirmedAdult: ["You must confirm that you are 18 or older."],
        },
      },
    });
  });

  it.each([null, "text", {}, { email: "x", password: 1 }])(
    "rejects %j",
    async (input) => {
      expect(await signUpWith(visitor(), input)).toMatchObject({
        error: { code: "invalid-input" },
      });
      expect(await signInWith(visitor(), input)).toMatchObject({
        error: { code: "invalid-input" },
      });
    },
  );
});
