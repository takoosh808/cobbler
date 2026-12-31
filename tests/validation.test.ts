import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import {
  completePasswordResetWith,
  confirmEmailLinkWith,
  requestPasswordResetWith,
  resendConfirmationWith,
  signInWith,
  signUpWith,
} from "../src/features/01-accounts/auth";
import { completeAccountWith } from "../src/features/01-accounts/completion";
import { passwordFailure } from "../src/features/01-accounts/password";
import {
  getProfileWith,
  updateOwnProfileWith,
} from "../src/features/02-profiles/profiles";
import { profileInput } from "../src/features/02-profiles/schemas";
import { succeed } from "../src/shared";
import type { Database } from "../src/shared/database.types";
import { allowedNames, badLinks, goodLinks } from "./fixtures";

const offline = createClient<Database>("http://127.0.0.1:1", "k", {
  auth: { persistSession: false, autoRefreshToken: false },
});

const signUp = {
  email: "a@example.com",
  confirmedAdult: true,
  captchaToken: "token",
};

const completion = {
  password: "password",
  role: "developer",
  displayName: "Sam",
  confirmedAdult: true,
};

const profile = { displayName: "Sam", bio: "", websiteUrl: "" };

const invisible = [
  0x0, 0x1, 0x1f, 0x7f, 0x9f, 0xad, 0x34f, 0x600, 0x605, 0x61c, 0x6dd, 0x70f,
  0x890, 0x891, 0x8e2, 0x115f, 0x1160, 0x17b4, 0x17b5, 0x180b, 0x180f, 0x200b,
  0x200f, 0x2028, 0x202e, 0x2060, 0x206f, 0x2800, 0x3164, 0xfe00, 0xfe0f,
  0xfeff, 0xffa0, 0xfff0, 0xfffb, 0x110bd, 0x110cd, 0x13430, 0x1343f, 0x1bca0,
  0x1bca3, 0x1d173, 0x1d17a, 0xe0000, 0xe0fff, 0xd800, 0xdfff, 0xe000, 0xf8ff,
  0xfffc, 0x16fe4, 0x1d159, 0xf0000, 0xffffd, 0x100000, 0x10fffd,
];

function around(code: number): string {
  return `a${String.fromCodePoint(code)}b`;
}

describe("sign up and completion input", () => {
  it.each([
    ["confirmedAdult", { confirmedAdult: undefined }],
    ["email", { email: "nope" }],
  ])("names the sign up %s field for %j", async (field, change) => {
    expect(
      await signUpWith(offline, { ...signUp, ...change }),
    ).toHaveProperty(["error", "fields", field]);
  });

  it.each([
    ["confirmedAdult", { confirmedAdult: undefined }],
    ["password", { password: "a".repeat(7) }],
    ["password", { password: "a".repeat(73) }],
    ["password", { password: "пароль".repeat(7) }],
    ["role", { role: "admin" }],
    ["displayName", { displayName: 5 }],
    ["displayName", { displayName: "\u0301" }],
  ])("names the completion %s field for %j", async (field, change) => {
    expect(
      await completeAccountWith(offline, { ...completion, ...change }),
    ).toHaveProperty(["error", "fields", field]);
  });

  it("rejects input that is not an object, as sign in does", async () => {
    const invalid = { error: { code: "invalid-input" } };
    expect(await signUpWith(offline, null)).toMatchObject(invalid);
    expect(await signInWith(offline, null)).toMatchObject(invalid);
  });
});

describe("email and password requests", () => {
  it("reject bad input before calling the server", async () => {
    const invalid = { error: { code: "invalid-input" } };
    const address = { email: "nope" };
    expect(await requestPasswordResetWith(offline, address)).toMatchObject(
      invalid,
    );
    expect(await resendConfirmationWith(offline, address)).toMatchObject(
      invalid,
    );
    for (const password of ["a".repeat(7), "пароль".repeat(7)]) {
      expect(
        await completePasswordResetWith(offline, { password }),
      ).toMatchObject(invalid);
    }
  });

  it("report an Auth refusal as a refused password, not an outage", () => {
    const refusal = { name: "AuthApiError", code: "validation_failed" };
    expect(passwordFailure({ ...refusal, status: 422 })).toEqual({
      code: "rejected-password",
    });
    expect(passwordFailure({ ...refusal, status: 500 })).toEqual({
      code: "unavailable",
    });
  });

  it("reject malformed email links", async () => {
    for (const params of [{}, { token_hash: "x", type: "magiclink" }]) {
      expect(await confirmEmailLinkWith(offline, params)).toEqual({
        ok: false,
        error: { code: "invalid-link" },
      });
    }
  });
});

describe("profile input", () => {
  it.each([
    { displayName: "" },
    { displayName: "a".repeat(81) },
    { bio: "a".repeat(1001) },
    { websiteUrl: undefined },
  ])("rejects %j", async (change) => {
    expect(
      await updateOwnProfileWith(offline, { ...profile, ...change }),
    ).toMatchObject({ error: { code: "invalid-input" } });
  });

  it("accepts the longest values and drops unknown keys", () => {
    const longest = {
      displayName: "a".repeat(80),
      bio: "a".repeat(1000),
      websiteUrl: " ",
    };
    expect(profileInput.parse({ ...longest, id: "x", accountId: "x" })).toEqual(
      { ...longest, websiteUrl: null },
    );
  });

  it("rejects invisible characters in names and bios", () => {
    const accepted = invisible.filter(
      (code) =>
        profileInput.safeParse({ ...profile, displayName: around(code) })
          .success ||
        (![0x9, 0xa, 0xd, 0xfe0f].includes(code) &&
          profileInput.safeParse({ ...profile, bio: around(code) }).success),
    );
    expect(accepted).toEqual([]);
  });

  it("allows line breaks and tabs in bios only", () => {
    for (const code of [0x9, 0xa, 0xd]) {
      const value = around(code);
      expect(profileInput.safeParse({ ...profile, bio: value }).success).toBe(
        true,
      );
      expect(
        profileInput.safeParse({ ...profile, displayName: value }).success,
      ).toBe(false);
    }
  });

  it("allows names in any script", () => {
    for (const displayName of allowedNames) {
      expect(profileInput.parse({ ...profile, displayName })).toMatchObject({
        displayName,
      });
    }
  });

  it("accepts only public https links", () => {
    const parses = (websiteUrl: string) =>
      profileInput.safeParse({ ...profile, websiteUrl }).success;
    expect(badLinks.filter(parses)).toEqual([]);
    expect(goodLinks.filter((link) => !parses(link))).toEqual([]);
  });

  it.each([
    ["https://bücher.example", /international domain names/],
    [`https://example.com/${"é".repeat(40)}`, /we encode special characters/],
    ["http://example.com", /starts with https/],
  ])("explains why %s is refused", (websiteUrl, message) => {
    const result = profileInput.safeParse({ ...profile, websiteUrl });
    expect(result.error?.issues[0]?.message).toMatch(message);
  });

  it("treats a malformed account id as not found", async () => {
    const signedIn = () => Promise.resolve(succeed("someone"));
    expect(await getProfileWith(offline, "not-an-id", signedIn)).toEqual({
      ok: false,
      error: { code: "not-found" },
    });
  });
});
