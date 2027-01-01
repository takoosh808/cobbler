import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { captchaToken } from "../fixtures";
import {
  administrator,
  freshEmail,
  password,
  unfinished,
  visitor,
} from "./stack";

const config = readFileSync(
  new URL("../../supabase/config.toml", import.meta.url),
  "utf8",
);
const projectId = /^project_id = "([^"]+)"/m.exec(config)?.[1] ?? "";
const database = `supabase_db_${projectId}`;

type Unfinished = Awaited<ReturnType<typeof unfinished>>;

let account: Unfinished;

beforeAll(async () => {
  account = await unfinished();
  const updateUserResult = await account.client.auth.updateUser({ password });
  expect(updateUserResult.error).toBeNull();
});

const request = {
  new_role: "developer",
  new_display_name: "Sam",
  new_password: password,
  confirmed_adult: true,
} as const;

async function refusal(change: object, client = account.client) {
  const { error } = await client.rpc("complete_account", {
    ...request,
    ...change,
  });
  return error?.code ?? "accepted";
}

async function completeWithProofAged(seconds: number): Promise<string> {
  const { data } = await account.client.auth.getClaims();
  const claims = {
    ...data?.claims,
    amr: [{ method: "otp", timestamp: Math.floor(Date.now() / 1000) - seconds }],
  };
  const sql = `begin;
    select set_config('request.jwt.claims', '${JSON.stringify(claims)}', true);
    select public.complete_account('developer', 'Sam', '${password}', true);
    rollback;`;
  try {
    execFileSync(
      "docker",
      ["exec", "-i", database, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1"],
      { input: sql, stdio: ["pipe", "ignore", "pipe"] },
    );
    return "accepted";
  } catch (error) {
    return String(error);
  }
}

describe("an account without a profile", () => {
  it("can neither read nor create profiles", async () => {
    const profiles = () => account.client.from("profiles");
    expect((await profiles().select("id")).data).toEqual([]);
    const insert = await profiles().insert({
      id: account.id,
      role: "business",
      display_name: "Sam",
    });
    expect(insert.error?.code).toBe("42501");
  });

  it("is not completed by a request that breaks a rule", async () => {
    expect(await refusal({ confirmed_adult: false })).toBe("23514");
    expect(await refusal({ new_role: "admin" })).toBe("22P02");
    expect(await refusal({ new_display_name: "\u0301" })).toBe("23514");
    expect(await refusal({ new_password: "another password" })).toBe("28P01");
    expect(await refusal({}, visitor())).toBe("42501");
  });

  it("cannot be completed with only a password session", async () => {
    const email = freshEmail();
    const createUserResult = await administrator().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    expect(createUserResult.error).toBeNull();
    const client = visitor();
    const signInWithPasswordResult = await client.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken },
    });
    expect(signInWithPasswordResult.error).toBeNull();
    expect(await refusal({}, client)).toBe("42501");
  });

  it("needs email proof from the last 15 minutes", async () => {
    expect(await completeWithProofAged(14 * 60)).toBe("accepted");
    expect(await completeWithProofAged(16 * 60)).toContain(
      "a recent email link is required",
    );
  });
});

describe("account rules in the database", () => {
  it("end every other session and keep the role", async () => {
    const other = visitor();
    const signInWithPasswordResult = await other.auth.signInWithPassword({
      email: account.email,
      password,
      options: { captchaToken },
    });
    expect(signInWithPasswordResult.error).toBeNull();
    expect(await refusal({})).toBe("accepted");
    expect((await other.auth.refreshSession()).error).not.toBeNull();
    expect(await refusal({ new_role: "business" })).toBe("23505");
  });

  it("refuse a phone number", async () => {
    const moved = await account.client.auth.updateUser({
      phone: "+15555550123",
    });
    expect(moved.error).not.toBeNull();
    const stored = await administrator().auth.admin.getUserById(account.id);
    expect(stored.data.user?.phone ?? "").toBe("");
  });

  it("cap user metadata", async () => {
    const direct = await visitor().auth.signUp({
      email: freshEmail(),
      password,
      options: { captchaToken, data: { filler: "a".repeat(3000) } },
    });
    expect(direct.error).not.toBeNull();
  });

  it("reject anonymous users", async () => {
    const anonymous = await visitor().auth.signInAnonymously({
      options: { captchaToken },
    });
    expect(anonymous.error).not.toBeNull();
  });
});
