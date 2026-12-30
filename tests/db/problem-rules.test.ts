import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  browseProblemsWith,
  closeProblemWith,
  createProblemWith,
  listOwnProblemsWith,
} from "../../src/features/03-problems/problems";
import { member, unfinished, visitor } from "./stack";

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
});

describe("browsing", () => {
  it("pages through open problems of one category", async () => {
    const owner = await member("business");
    const closing = await createProblemWith(owner.client, {
      ...input,
      category: "integration",
    });
    const rows = Array.from({ length: 21 }, (_, index) => ({
      ...row,
      title: `Paged ${String(index)}`,
      category: "integration" as const,
    }));
    await owner.client.from("problems").insert(rows);
    await closeProblemWith(
      owner.client,
      closing.ok ? closing.value.id.value : "",
    );

    const filter = { category: "integration" };
    const first = await browseProblemsWith(developer.client, filter);
    if (!first.ok || first.value.next === null) {
      throw new Error("Expected a second page");
    }
    expect(first.value.items).toHaveLength(20);
    expect(first.value.items[0]?.title).toBe("Paged 20");
    const second = await browseProblemsWith(developer.client, {
      ...filter,
      after: first.value.next,
    });
    expect(second).toMatchObject({
      value: { items: [{ title: "Paged 0" }], next: null },
    });
    const own = await listOwnProblemsWith(owner.client, {});
    expect(own.ok && own.value.items).toHaveLength(20);
    expect(await listOwnProblemsWith(developer.client, {})).toMatchObject({
      value: { items: [] },
    });
  });
});

describe("new database objects", () => {
  it("grant nothing to visitors or accounts until asked to", () => {
    const config = readFileSync(
      new URL("../../supabase/config.toml", import.meta.url),
      "utf8",
    );
    const project = /^project_id = "([^"]+)"/m.exec(config)?.[1] ?? "";
    const sql = `begin;
      create table public.probe (id int);
      create function public.probe() returns int language sql as 'select 1';
      select bool_or(has_table_privilege(name, 'public.probe', 'select, insert, update, delete')
        or has_function_privilege(name, 'public.probe()', 'execute'))
      from unnest(array['anon', 'authenticated']) as name;
      rollback;`;
    const output = execFileSync(
      "docker",
      ["exec", "-i", `supabase_db_${project}`, "psql", "-U", "postgres", "-qtA"],
      { input: sql, encoding: "utf8" },
    );
    expect(output.trim()).toBe("f");
  });
});
