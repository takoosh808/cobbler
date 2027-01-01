import { beforeAll, describe, expect, it } from "vitest";
import {
  browseProblemsWith,
  closeProblemWith,
  createProblemWith,
  listOwnProblemsWith,
} from "../../src/features/03-problems/problems";
import { joinedText, strayJoiners } from "../fixtures";
import { member, runSql, unfinished, visitor } from "./stack";

type Account = Awaited<ReturnType<typeof member>>;

let business: Account;
let developer: Account;

beforeAll(async () => {
  [business, developer] = await Promise.all([
    member("business"),
    member("developer"),
  ]);
});

const input = {
  type: "task",
  priority: "normal",
  expectedResult: "It works.",
  title: "Fix checkout",
  description: "The button does nothing.\nSince Monday.",
  doneWhen: "An order can be placed.",
  rewardUsd: "50",
  category: "website",
};

const row = {
  title: "Direct",
  description: "Direct",
  done_when: "Direct",
  reward_usd: 1,
  category: "other",
  type: "task",
  priority: "low",
  expected_result: "Direct",
} as const;

const failed = (code: string) => ({ ok: false, error: { code } });

describe("posting a problem", () => {
  it("is refused to everyone but a completed business", async () => {
    expect(await createProblemWith(developer.client, input)).toEqual(
      failed("forbidden"),
    );
    expect(await createProblemWith(visitor(), input)).toEqual(
      failed("unauthenticated"),
    );
    const pending = await unfinished();
    for (const client of [pending.client, visitor()]) {
      const direct = await client.from("problems").insert(row);
      expect(direct.error?.code).toBe("42501");
    }
    expect((await pending.client.from("problems").select("id")).data).toEqual(
      [],
    );
    const hidden = await visitor().from("problems").select("id");
    expect(hidden.error?.code).toBe("42501");
  });

  it("is held to the text and reward rules by the database", async () => {
    const wrong: object[] = [];
    for (const change of [
      { title: "" },
      { title: " padded" },
      { title: "a\nb" },
      { title: "\u0301" },
      { title: "a\u202eb" },
      { title: "a".repeat(121) },
      { description: "\u0301\n\u0301" },
      { description: "text\n" },
      { description: "a\u200bb" },
      { description: "a".repeat(4001) },
      { done_when: "" },
      { done_when: "a".repeat(1001) },
      { reward_usd: 0 },
      { reward_usd: 100_001 },
    ]) {
      const { error } = await business.client
        .from("problems")
        .insert({ ...row, ...change });
      if (error?.code !== "23514") {
        wrong.push(change);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("accepts joined emoji and scripts but no stray joiners", async () => {
    const wrong: string[] = [];
    for (const [texts, expected] of [
      [joinedText, undefined],
      [strayJoiners, "23514"],
    ] as const) {
      for (const text of texts) {
        const posted = await business.client
          .from("problems")
          .insert({ ...row, title: text, description: text });
        const bio = await business.client
          .from("profiles")
          .update({ bio: text })
          .eq("id", business.id);
        const bare = text === "\u0301\u200c";
        if (
          posted.error?.code !== expected ||
          bio.error?.code !== (bare ? undefined : expected)
        ) {
          wrong.push(text);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe("browsing", () => {
  it("pages through open problems of one category and through your own", async () => {
    const owner = await member("business");
    const run = crypto.randomUUID().slice(0, 8);
    const closing = await createProblemWith(owner.client, {
      ...input,
      category: "integration",
    });
    const rows = Array.from({ length: 21 }, (_, index) => ({
      ...row,
      title: `${run} ${String(index)}`,
      description: "a".repeat(300),
      category: "integration" as const,
    }));
    await owner.client.from("problems").insert(rows);
    const closed = closing.ok ? closing.value.id.value : "";
    await closeProblemWith(owner.client, closed);

    const filter = { category: "integration" };
    const first = await browseProblemsWith(developer.client, filter);
    if (!first.ok || first.value.next === null) {
      throw new Error("Expected a second page");
    }
    expect(first.value.items).toHaveLength(20);
    expect(first.value.items[0]).toMatchObject({
      title: `${run} 20`,
      summary: `${"a".repeat(200)}…`,
    });
    const second = await browseProblemsWith(developer.client, {
      ...filter,
      after: first.value.next,
    });
    expect(second.ok && second.value.items[0]?.title).toBe(`${run} 0`);

    const own = await listOwnProblemsWith(owner.client, {});
    if (!own.ok || own.value.next === null) {
      throw new Error("Expected a second page of own problems");
    }
    const rest = await listOwnProblemsWith(owner.client, {
      after: own.value.next,
    });
    expect(rest).toMatchObject({
      value: {
        items: [{ title: `${run} 0` }, { id: { value: closed } }],
        next: null,
      },
    });
    expect(await listOwnProblemsWith(developer.client, {})).toMatchObject({
      value: { items: [] },
    });
  });
});

describe("new database objects", () => {
  it("grant nothing to visitors or accounts until asked to", () => {
    const sql = `begin;
      create table public.probe (id int);
      create function public.probe() returns int language sql as 'select 1';
      select bool_or(has_table_privilege(name, 'public.probe', 'select, insert, update, delete')
        or has_function_privilege(name, 'public.probe()', 'execute'))
      from unnest(array['anon', 'authenticated']) as name;
      rollback;`;
    expect(runSql(sql)).toBe("f");
  });
});
