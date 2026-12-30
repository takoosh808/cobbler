import { beforeAll, describe, expect, it } from "vitest";
import { invisibleRanges } from "../../src/features/02-profiles/characters";
import { profileInput } from "../../src/features/02-profiles/schemas";
import { allowedNames, badLinks, goodLinks } from "../fixtures";
import { member } from "./stack";

let owner: Awaited<ReturnType<typeof member>>;

beforeAll(async () => {
  owner = await member("developer");
});

async function update(change: {
  display_name?: string;
  bio?: string;
  website_url?: string;
}) {
  const { error } = await owner.client
    .from("profiles")
    .update(change)
    .eq("id", owner.id);
  return error?.code ?? "accepted";
}

const storable = invisibleRanges
  .flatMap(([first, last]) => [first, last])
  .filter((code) => code !== 0 && (code < 0xd800 || code > 0xdfff));

const layout = [0x9, 0xa, 0xd];

async function unexpected<Value>(
  values: readonly Value[],
  change: (value: Value) => Parameters<typeof update>[0],
  expected: (value: Value) => string,
) {
  const wrong: Value[] = [];
  for (const value of values) {
    if ((await update(change(value))) !== expected(value)) {
      wrong.push(value);
    }
  }
  return wrong;
}

const rejected = () => "23514";
const accepted = () => "accepted";

describe("database constraints", () => {
  it("reject names and bios outside the limits", async () => {
    const names = ["", " padded ", "\u00a0Sam", "Sam\u3000", "\u2003", "a\tb"];
    const noBase = ["\u0301", "\u0301 \u0302", "\u093f\u094d"];
    expect(
      await unexpected(
        [...names, ...noBase, "a".repeat(81)],
        (display_name) => ({ display_name }),
        rejected,
      ),
    ).toEqual([]);
    expect(await update({ bio: "a".repeat(1001) })).toBe("23514");
  });

  it("reject invisible characters in names", async () => {
    expect(
      await unexpected(
        storable,
        (code) => ({ display_name: `a${String.fromCodePoint(code)}b` }),
        rejected,
      ),
    ).toEqual([]);
  });

  it("reject invisible characters in bios, except layout", async () => {
    expect(
      await unexpected(
        storable,
        (code) => ({ bio: `a${String.fromCodePoint(code)}b` }),
        (code) =>
          layout.includes(code) || code === 0xfe0f ? "accepted" : "23514",
      ),
    ).toEqual([]);
  });

  it("allow names in any script", async () => {
    expect(
      await unexpected(
        allowedNames,
        (display_name) => ({ display_name }),
        accepted,
      ),
    ).toEqual([]);
  });

  it("reject the links the app rejects", async () => {
    expect(
      await unexpected(badLinks, (website_url) => ({ website_url }), rejected),
    ).toEqual([]);
  });

  it("store every link the app accepts", async () => {
    const stored = goodLinks.map(
      (websiteUrl) =>
        profileInput.parse({ displayName: "Sam", bio: "", websiteUrl })
          .websiteUrl ?? "",
    );
    expect(
      await unexpected(stored, (website_url) => ({ website_url }), accepted),
    ).toEqual([]);
  });
});
