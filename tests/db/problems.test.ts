import { beforeAll, describe, expect, it } from "vitest";
import {
  closeProblemWith,
  createProblemWith,
  getProblemWith,
  updateProblemWith,
} from "../../src/features/03-problems/problems";
import { saveLatest } from "./delivery-setup";
import { member, raceAgainst } from "./stack";

type Account = Awaited<ReturnType<typeof member>>;

let business: Account;
let rival: Account;
let developer: Account;

beforeAll(async () => {
  [business, rival, developer] = await Promise.all([
    member("business"),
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

async function post(change: object = {}) {
  const made = await createProblemWith(business.client, {
    ...input,
    ...change,
  });
  if (!made.ok) {
    throw new Error("Could not post a problem");
  }
  return made.value;
}

describe("a business", () => {
  it("creates, edits and closes its own problem for good", async () => {
    const problem = await post();
    const id = problem.id.value;
    expect(problem).toMatchObject({
      rewardUsd: 50,
      businessName: "business",
      state: { status: "open" },
    });
    expect(
      await saveLatest(business, id, {
        ...input,
        title: "Fix payments",
      }),
    ).toMatchObject({ ok: true, value: { title: "Fix payments" } });
    const closed = await business.client
      .from("problems")
      .update({ closed_at: "2000-01-01T00:00:00Z" })
      .eq("id", id)
      .select("closed_at")
      .single();
    expect(closed.data?.closed_at).not.toContain("2000");
    for (const change of [{ closed_at: null }, { title: "Reopened" }]) {
      const attempt = await business.client
        .from("problems")
        .update(change)
        .eq("id", id)
        .select("id");
      expect(attempt.data).toEqual([]);
    }
    expect(await saveLatest(business, id, input)).toEqual(
      failed("problem-closed"),
    );
    expect(await closeProblemWith(business.client, id)).toEqual(
      failed("problem-closed"),
    );
  });

  it("cannot save over a change made after the page was opened", async () => {
    const opened = await post();
    const id = opened.id.value;
    const save = (change: object) =>
      updateProblemWith(business.client, id, opened.updatedAt, {
        ...input,
        ...change,
      });
    expect(await save({ title: "Newer title" })).toMatchObject({ ok: true });
    expect(await save({ rewardUsd: "75" })).toEqual(failed("problem-changed"));
    expect(
      await updateProblemWith(business.client, id, undefined, input),
    ).toEqual(failed("problem-changed"));
    expect(await getProblemWith(business.client, id)).toMatchObject({
      value: { title: "Newer title", rewardUsd: 50 },
    });
  });

  it("cannot save over a change that is not committed yet", async () => {
    const opened = await post();
    const id = opened.id.value;
    const saved = await raceAgainst(
      `update public.problems set title = 'Newer title' where id = '${id}';`,
      () => updateProblemWith(business.client, id, opened.updatedAt, input),
    );
    expect(saved).toEqual(failed("problem-changed"));
  });

  it("cannot change another business's problem", async () => {
    const id = (await post()).id.value;
    for (const account of [rival, developer]) {
      const attempt = await account.client
        .from("problems")
        .update({ title: "Stolen", closed_at: new Date().toISOString() })
        .eq("id", id)
        .select("id");
      expect(attempt.data).toEqual([]);
      expect(await closeProblemWith(account.client, id)).toEqual(
        failed("not-found"),
      );
    }
  });

  it("cannot set protected columns or delete", async () => {
    const id = (await post()).id.value;
    const table = () => business.client.from("problems");
    for (const attempt of [
      await table().insert({ ...row, business_id: rival.id }),
      await table().insert({ ...row, closed_at: null }),
      await table().update({ business_id: rival.id }).eq("id", id),
      await table().update({ created_at: "2000-01-01" }).eq("id", id),
      await table().delete().eq("id", id),
    ]) {
      expect(attempt.error?.code).toBe("42501");
    }
  });
});
