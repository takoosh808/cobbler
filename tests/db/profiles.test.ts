import { beforeAll, describe, expect, it } from "vitest";
import { signUpWith } from "../../src/features/01-accounts/auth";
import {
  getOwnProfileWith,
  getProfileWith,
  updateOwnProfileWith,
} from "../../src/features/02-profiles/profiles";
import type { Role } from "../../src/features/01-accounts/auth";
import { administrator, freshEmail, password, visitor } from "./stack";

async function member(role: Role) {
  const client = visitor();
  const result = await signUpWith(client, {
    email: freshEmail(),
    password,
    role,
    displayName: role,
    confirmedAdult: true,
  });
  expect(result.ok).toBe(true);
  const { data } = await client.auth.getUser();
  const id = data.user?.id ?? "";
  return { client, id };
}

type Member = Awaited<ReturnType<typeof member>>;

let business: Member;
let developer: Member;

beforeAll(async () => {
  business = await member("business");
  developer = await member("developer");
});

async function stored(id: string) {
  const { data } = await administrator()
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();
  return data;
}

const edit = {
  displayName: "Renamed",
  bio: "Fixes things.",
  websiteUrl: "https://example.com/me",
};

describe.each([
  ["business", () => business, () => developer],
  ["developer", () => developer, () => business],
])("%s profile access", (role, own, other) => {
  it("can edit its own profile", async () => {
    expect(await updateOwnProfileWith(own().client, edit)).toMatchObject({
      ok: true,
      value: { ...edit, role, accountId: { value: own().id } },
    });
    expect(await getOwnProfileWith(own().client)).toMatchObject({
      ok: true,
      value: edit,
    });
  });

  it("cannot edit another profile", async () => {
    const before = await stored(other().id);
    const attempt = await own()
      .client.from("profiles")
      .update({ display_name: "Stolen", bio: "Stolen" })
      .eq("id", other().id)
      .select("id");
    expect(attempt.error).toBeNull();
    expect(attempt.data).toEqual([]);
    expect(await stored(other().id)).toEqual(before);
  });

  it("changes only itself with an unfiltered style update", async () => {
    const before = await stored(other().id);
    const attempt = await own()
      .client.from("profiles")
      .update({ bio: "Everyone" })
      .neq("bio", "Everyone")
      .select("id");
    expect(attempt.data).toEqual([{ id: own().id }]);
    expect(await stored(other().id)).toEqual(before);
  });

  it("ignores an account id smuggled into the input", async () => {
    const before = await stored(other().id);
    const result = await updateOwnProfileWith(own().client, {
      ...edit,
      id: other().id,
      accountId: other().id,
    });
    expect(result).toMatchObject({ value: { accountId: { value: own().id } } });
    expect(await stored(other().id)).toEqual(before);
  });

  it.each([
    { role: "business" as const },
    { role: "developer" as const },
    { id: "00000000-0000-4000-8000-000000000000" },
    { adult_confirmed_at: "2000-01-01T00:00:00Z" },
    { created_at: "2000-01-01T00:00:00Z" },
  ])("cannot change protected column %j", async (change) => {
    const before = await stored(own().id);
    const attempt = await own()
      .client.from("profiles")
      .update(change)
      .eq("id", own().id);
    expect(attempt.error?.code).toBe("42501");
    expect(await stored(own().id)).toEqual(before);
  });

  it("cannot insert, upsert or delete profiles", async () => {
    const row = { id: other().id, role: "business", display_name: "X" } as const;
    const before = await stored(other().id);
    const profiles = () => own().client.from("profiles");
    expect((await profiles().insert(row)).error?.code).toBe("42501");
    expect((await profiles().upsert(row)).error?.code).toBe("42501");
    expect((await profiles().delete().eq("id", other().id)).error?.code).toBe(
      "42501",
    );
    expect(await stored(other().id)).toEqual(before);
  });

  it("can read another profile without the age record", async () => {
    expect(await getProfileWith(own().client, other().id)).toMatchObject({
      ok: true,
      value: { accountId: { value: other().id } },
    });
    const age = await own()
      .client.from("profiles")
      .select("adult_confirmed_at");
    expect(age.error?.code).toBe("42501");
  });

  it("cannot change its role through user metadata", async () => {
    await own().client.auth.updateUser({ data: { role: "admin" } });
    expect(await getOwnProfileWith(own().client)).toMatchObject({
      value: { role },
    });
  });
});

describe("visitors", () => {
  it("cannot read or edit profiles", async () => {
    const client = visitor();
    const read = await client.from("profiles").select("id");
    expect(read.error?.code).toBe("42501");
    const write = await client
      .from("profiles")
      .update({ bio: "x" })
      .eq("id", business.id);
    expect(write.error?.code).toBe("42501");
    expect(await getOwnProfileWith(client)).toEqual({
      ok: false,
      error: { code: "unauthenticated" },
    });
    expect(await getProfileWith(client, business.id)).toEqual({
      ok: false,
      error: { code: "unauthenticated" },
    });
    expect(await updateOwnProfileWith(client, edit)).toEqual({
      ok: false,
      error: { code: "unauthenticated" },
    });
  });
});

describe("profile validation", () => {
  it.each([
    { ...edit, displayName: "" },
    { ...edit, displayName: "a\nb" },
    { ...edit, displayName: "a".repeat(81) },
    { ...edit, bio: "a".repeat(1001) },
    { ...edit, websiteUrl: "javascript:alert(1)" },
    { ...edit, websiteUrl: "http://example.com" },
    { displayName: "Sam" },
    null,
  ])("rejects %j", async (input) => {
    expect(
      await updateOwnProfileWith(developer.client, input),
    ).toMatchObject({ ok: false, error: { code: "invalid-input" } });
  });

  it("stores an empty website as none", async () => {
    expect(
      await updateOwnProfileWith(developer.client, {
        ...edit,
        websiteUrl: " ",
      }),
    ).toMatchObject({ value: { websiteUrl: null } });
  });

  it.each([
    { display_name: "" },
    { display_name: " padded " },
    { display_name: "a\tb" },
    { bio: "a".repeat(1001) },
    { website_url: "javascript:alert(1)" },
  ])("is also enforced by the database for %j", async (change) => {
    const attempt = await developer.client
      .from("profiles")
      .update(change)
      .eq("id", developer.id);
    expect(attempt.error?.code).toBe("23514");
  });

  it.each(["not-an-id", 5, undefined])(
    "treats profile id %j as not found",
    async (id) => {
      expect(await getProfileWith(developer.client, id)).toEqual({
        ok: false,
        error: { code: "not-found" },
      });
    },
  );
});
