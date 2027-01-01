import { describe, expect, it } from "vitest";
import {
  confirmEmailLinkWith,
  currentAccountWith,
  requestPasswordResetWith,
  signInWith,
  signOutWith,
  signUpWith,
} from "../../src/features/01-accounts/auth";
import { completeAccountWith } from "../../src/features/01-accounts/completion";
import { roles } from "../../src/features/01-accounts/schemas";
import { captchaToken } from "../fixtures";
import {
  emailLink,
  freshEmail,
  password,
  unfinished,
  visitor,
} from "./stack";

const done = { ok: true, value: null };

describe.each(roles)("%s account", (role) => {
  it("signs up, confirms, completes, signs out and signs in", async () => {
    const client = visitor();
    const email = freshEmail();
    const signUp = { email, confirmedAdult: "on", captchaToken };
    const wrong = { ok: false, error: { code: "invalid-credentials" } };

    expect(await signUpWith(client, signUp)).toEqual(done);
    expect(await signInWith(client, { email, password, captchaToken })).toEqual(wrong);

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
    expect(await currentAccountWith(client)).toEqual({
      ok: true,
      value: { state: "unfinished" },
    });
    expect(
      await completeAccountWith(client, {
        password,
        role,
        displayName: "  Sam  ",
        confirmedAdult: "on",
      }),
    ).toEqual(done);
    const member = {
      value: { state: "member", account: { role, confirmedAdult: true } },
    };
    expect(await currentAccountWith(client)).toMatchObject(member);

    expect(await signOutWith(client)).toEqual(done);
    expect(await currentAccountWith(client)).toEqual({
      ok: true,
      value: { state: "visitor" },
    });
    expect(await signInWith(client, { email, password, captchaToken })).toEqual(done);
    expect(await currentAccountWith(client)).toMatchObject(member);

    expect(await signUpWith(visitor(), signUp)).toEqual(done);
    expect(
      await signInWith(visitor(), { email, password: "wrong password", captchaToken }),
    ).toEqual(wrong);
  });
});

describe("someone else signing up with your address first", () => {
  it("keeps no password, session, role or name of theirs", async () => {
    const email = freshEmail();
    const chosen = {
      email,
      password: "attacker password",
      options: { captchaToken },
    };
    const attacker = visitor();
    const signUpResult = await attacker.auth.signUp({
      ...chosen,
      options: {
        captchaToken,
        data: {
          role: "business",
          display_name: "Attacker",
          confirmed_adult: true,
        },
      },
    });
    expect(signUpResult.error).toBeNull();

    const victim = await unfinished(fetch, email);
    expect((await attacker.auth.signInWithPassword(chosen)).error).toBeNull();
    const early = await attacker.rpc("complete_account", {
      new_role: "business",
      new_display_name: "Attacker",
      new_password: chosen.password,
      confirmed_adult: true,
    });
    expect(early.error?.code).toBe("42501");
    const moved = await attacker.auth.updateUser({ email: freshEmail() });
    expect(moved.error).not.toBeNull();

    expect(
      await completeAccountWith(victim.client, {
        password,
        role: "developer",
        displayName: "Victim",
        confirmedAdult: true,
      }),
    ).toEqual(done);

    expect((await attacker.from("profiles").select("id")).data).toEqual([]);
    const edit = await attacker
      .from("profiles")
      .update({ display_name: "Attacker" })
      .eq("id", victim.id)
      .select("id");
    expect(edit.data).toEqual([]);
    expect((await attacker.auth.refreshSession()).error).not.toBeNull();
    expect((await visitor().auth.signInWithPassword(chosen)).error?.code).toBe(
      "invalid_credentials",
    );
    const profile = await victim.client
      .from("profiles")
      .select("role, display_name")
      .eq("id", victim.id)
      .single();
    expect(profile.data).toEqual({ role: "developer", display_name: "Victim" });
  });
});

describe("losing the session to someone who knows an old password", () => {
  it("is reported as a session that ended", async () => {
    const chosen = {
      email: freshEmail(),
      password: "attacker password",
      options: { captchaToken },
    };
    const attacker = visitor();
    const signUpResult = await attacker.auth.signUp(chosen);
    expect(signUpResult.error).toBeNull();
    const victim = await unfinished(fetch, chosen.email);
    const signInWithPasswordResult = await attacker.auth.signInWithPassword(chosen);
    expect(signInWithPasswordResult.error).toBeNull();
    const updateUserResult = await attacker.auth.updateUser({ password: "another attacker password" });
    expect(updateUserResult.error).toBeNull();

    expect(
      await completeAccountWith(victim.client, {
        password,
        role: "developer",
        displayName: "Victim",
        confirmedAdult: true,
      }),
    ).toEqual({ ok: false, error: { code: "session-ended" } });
    expect(await currentAccountWith(victim.client)).toEqual({
      ok: true,
      value: { state: "visitor" },
    });
  });
});

describe("a confirmed account that was never completed", () => {
  it("is completed from a password reset link", async () => {
    const { email } = await unfinished();
    expect(await requestPasswordResetWith(visitor(), { email, captchaToken })).toEqual(done);
    const link = await emailLink(email, "recovery");
    const client = visitor();
    await confirmEmailLinkWith(client, link.params);
    expect(
      await completeAccountWith(client, {
        password,
        role: "business",
        displayName: "Sam",
        confirmedAdult: true,
      }),
    ).toEqual(done);
  });
});
