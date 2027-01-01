import { beforeAll, describe, expect, it } from "vitest";
import {
  browseProblemsWith,
  createProblemWith,
  getProblemWith,
  updateProblemWith,
} from "../../src/features/03-problems/problems";
import { applyToProblemWith } from "../../src/features/04-applications/applications";
import { failed, problemFields, type Account } from "./delivery-setup";
import { member, runSql } from "./stack";

let business: Account;
let developer: Account;

beforeAll(async () => {
  [business, developer] = await Promise.all([
    member("business"),
    member("developer"),
  ]);
});

const bug = {
  ...problemFields,
  type: "bug",
  priority: "high",
  category: "mobile",
  stepsToReproduce: "Open the cart.",
  technology: "Android",
  link: "https://example.com/log",
};

async function post(input: object): Promise<string> {
  const made = await createProblemWith(business.client, input);
  if (!made.ok) {
    throw new Error("Could not post a ticket");
  }
  return made.value.id.value;
}

function legacy(): string {
  return runSql(
    `insert into public.problems (business_id, title, description, done_when, reward_usd, category)
    values ('${business.id}', 'Old job', 'Old words', 'Works', 5, 'other') returning id;`,
  );
}

const apply = (id: string) =>
  applyToProblemWith(developer.client, id, {
    message: "Me.",
    termsVersion: 1,
  });

describe("tickets", () => {
  it("show a developer every field and filter by type and category", async () => {
    const id = await post(bug);
    const task = await post({ ...problemFields, category: "mobile" });
    const shown = await getProblemWith(developer.client, id);
    expect(shown).toMatchObject({
      value: {
        ticket: {
          type: "bug",
          priority: "high",
          expectedResult: "It works.",
          stepsToReproduce: "Open the cart.",
          technology: "Android",
          link: "https://example.com/log",
        },
      },
    });
    const number = shown.ok ? shown.value.ticketNumber : 0;
    expect(number).toBeGreaterThanOrEqual(100_000);
    const found = await browseProblemsWith(developer.client, {
      type: "bug",
      category: "mobile",
    });
    const ids = found.ok ? found.value.items.map((item) => item.id.value) : [];
    expect([ids.includes(id), ids.includes(task)]).toEqual([true, false]);
  });

  it("are held to their fields by the database", async () => {
    const id = await post(problemFields);
    const table = () => business.client.from("problems");
    for (const change of [
      { expected_result: null },
      { steps_to_reproduce: "Not a bug." },
      { type: "bug" as const },
      { link_url: "http://example.com" },
      { type: null, priority: null, expected_result: null },
    ]) {
      const { error } = await table().update(change).eq("id", id);
      expect(error?.code).toBe("23514");
    }
    const numbered = await table().update({ ticket_number: 100_000 }).eq("id", id);
    expect(numbered.error?.code).toBe("42501");
    const untyped = await table().insert({
      title: "Bare",
      description: "Bare",
      done_when: "Bare",
      reward_usd: 1,
      category: "other",
      ticket_number: 0,
    });
    expect(untyped.error?.code).toBe("42501");
  });

  it("lock the expected result after a developer applies", async () => {
    const id = await post(problemFields);
    await apply(id);
    expect(
      await updateProblemWith(business.client, id, {
        ...problemFields,
        expectedResult: "Something else.",
      }),
    ).toEqual(failed("terms-locked"));
    expect(
      await updateProblemWith(business.client, id, {
        ...problemFields,
        priority: "low",
      }),
    ).toMatchObject({ ok: true });
  });

  it("leave earlier jobs readable, editable and open to applications", async () => {
    const id = legacy();
    expect(await apply(id)).toMatchObject({ ok: true });
    expect(
      await updateProblemWith(business.client, id, {
        title: "Old job, renamed",
        description: "Old words",
        doneWhen: "Works",
        rewardUsd: 5,
        category: "other",
      }),
    ).toMatchObject({
      value: { ticket: null, state: { status: "open" } },
    });
  });
});
