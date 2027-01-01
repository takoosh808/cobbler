import { beforeAll, describe, expect, it } from "vitest";
import {
  getOwnProfileWith,
  getProfileWith,
  updateOwnProfileWith,
} from "../../src/features/02-profiles/profiles";
import { administrator, member, visitor } from "./stack";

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
});

describe("any signed-in account", () => {
  it("ignores an account id smuggled into the input", async () => {
    const before = await stored(business.id);
    const result = await updateOwnProfileWith(developer.client, {
      ...edit,
      id: business.id,
      accountId: business.id,
    });
    expect(result).toMatchObject({ value: { accountId: { value: developer.id } } });
    expect(await stored(business.id)).toEqual(before);
  });

  it("cannot change protected columns", async () => {
    const before = await stored(developer.id);
    for (const change of [
      { role: "business" } as const,
      { id: "00000000-0000-4000-8000-000000000000" },
      { adult_confirmed_at: "2000-01-01T00:00:00Z" },
      { created_at: "2000-01-01T00:00:00Z" },
    ]) {
      const attempt = await developer
        .client.from("profiles")
        .update(change)
        .eq("id", developer.id);
      expect(attempt.error?.code).toBe("42501");
    }
    expect(await stored(developer.id)).toEqual(before);
  });

  it("cannot insert, upsert or delete profiles", async () => {
    const row = { id: business.id, role: "business", display_name: "X" } as const;
    const before = await stored(business.id);
    const profiles = () => developer.client.from("profiles");
    expect((await profiles().insert(row)).error?.code).toBe("42501");
    expect((await profiles().upsert(row)).error?.code).toBe("42501");
    expect((await profiles().delete().eq("id", business.id)).error?.code).toBe(
      "42501",
    );
    expect(await stored(business.id)).toEqual(before);
  });

  it("can read another profile without the age record", async () => {
    expect(await getProfileWith(developer.client, business.id)).toMatchObject({
      ok: true,
      value: { accountId: { value: business.id } },
    });
    const age = await developer
      .client.from("profiles")
      .select("adult_confirmed_at");
    expect(age.error?.code).toBe("42501");
  });

  it("cannot change its role through user metadata", async () => {
    const updateUserResult = await developer.client.auth.updateUser({ data: { role: "admin" } });
    expect(updateUserResult.error).toBeNull();
    expect(await getOwnProfileWith(developer.client)).toMatchObject({
      value: { role: "developer" },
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
