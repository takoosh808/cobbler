import { beforeAll, describe, expect, it } from "vitest";
import {
  closeProblemWith,
  createProblemWith,
} from "../../src/features/03-problems/problems";
import {
  applyToProblemWith,
  getOwnApplicationWith,
  listApplicantsWith,
  listOwnApplicationsWith,
} from "../../src/features/04-applications/applications";
import { member, openSqlSession, runSql, visitor } from "./stack";

type Account = Awaited<ReturnType<typeof member>>;

let business: Account;
let rival: Account;
let developer: Account;
let other: Account;

beforeAll(async () => {
  [business, rival, developer, other] = await Promise.all([
    member("business"),
    member("business"),
    member("developer"),
    member("developer"),
  ]);
});

async function post(): Promise<string> {
  const made = await createProblemWith(business.client, {
    title: "Fix checkout",
    description: "Broken.",
    doneWhen: "Works.",
    rewardUsd: 50,
    category: "website",
  });
  if (!made.ok) {
    throw new Error("Could not post a problem");
  }
  return made.value.id.value;
}

const input = { message: "I can fix this." };
const failed = (code: string) => ({ ok: false, error: { code } });

describe("applying", () => {
  it("works once per developer and problem", async () => {
    const id = await post();
    expect(await applyToProblemWith(developer.client, id, input)).toMatchObject(
      { ok: true, value: { developerId: { value: developer.id } } },
    );
    expect(await applyToProblemWith(developer.client, id, input)).toEqual(
      failed("already-applied"),
    );
  });

  it("is refused once the problem is closed, even mid-close", async () => {
    const id = await post();
    const closing = openSqlSession();
    await closing.run(
      `begin; update public.problems set closed_at = now() where id = '${id}';`,
    );
    let settled = false;
    const applying = applyToProblemWith(developer.client, id, input).finally(
      () => {
        settled = true;
      },
    );
    await expect
      .poll(
        () =>
          settled ||
          runSql(
            "select exists (select 1 from pg_stat_activity where wait_event_type = 'Lock' and query ilike '%applications%');",
          ) === "t",
        { timeout: 5000 },
      )
      .toBe(true);
    await closing.run("commit;");
    closing.end();
    expect(await applying).toEqual(failed("problem-closed"));

    const direct = await other.client
      .from("applications")
      .insert({ problem_id: id, ...input });
    expect(direct.status).toBe(409);
  });

  it("is refused to businesses, visitors and unknown problems", async () => {
    const id = await post();
    const closed = await post();
    await closeProblemWith(business.client, closed);
    for (const problem of [id, closed]) {
      for (const account of [business, rival]) {
        expect(
          await applyToProblemWith(account.client, problem, input),
        ).toEqual(failed("forbidden"));
      }
    }
    const direct = await visitor()
      .from("applications")
      .insert({ problem_id: id, ...input });
    expect(direct.error?.code).toBe("42501");
    expect(
      await applyToProblemWith(developer.client, crypto.randomUUID(), input),
    ).toEqual(failed("not-found"));
  });

  it("cannot be forged, changed, withdrawn or stored unchecked", async () => {
    const id = await post();
    const table = () => developer.client.from("applications");
    const forged = await table().insert({
      problem_id: id,
      developer_id: other.id,
      ...input,
    });
    expect(forged.error?.code).toBe("42501");
    for (const message of ["", " x", "a\u202eb", "a".repeat(1001)]) {
      const bad = await table().insert({ problem_id: id, message });
      expect(bad.error?.code).toBe("23514");
    }
    await applyToProblemWith(developer.client, id, input);
    const edited = await table().update(input).eq("problem_id", id);
    expect(edited.error?.code).toBe("42501");
    const removed = await table().delete().eq("problem_id", id);
    expect(removed.error?.code).toBe("42501");
  });
});

describe("an application", () => {
  it("is visible only to its developer and the posting business", async () => {
    const id = await post();
    await applyToProblemWith(developer.client, id, input);
    const seenBy = async (account: Account) => {
      const { data } = await account.client
        .from("applications")
        .select("developer_id")
        .eq("problem_id", id);
      return data?.map((row) => row.developer_id);
    };

    expect(await seenBy(developer)).toEqual([developer.id]);
    expect(await seenBy(business)).toEqual([developer.id]);
    expect(await seenBy(rival)).toEqual([]);
    expect(await seenBy(other)).toEqual([]);
    const hidden = await visitor().from("applications").select("message");
    expect(hidden.error?.code).toBe("42501");

    expect(await listApplicantsWith(business.client, id, {})).toMatchObject({
      value: { items: [{ developerName: "developer" }], next: null },
    });
    for (const account of [rival, developer]) {
      expect(await listApplicantsWith(account.client, id, {})).toEqual(
        failed("not-found"),
      );
    }
    expect(await getOwnApplicationWith(developer.client, id)).toMatchObject({
      value: input,
    });
    expect(await getOwnApplicationWith(other.client, id)).toEqual({
      ok: true,
      value: null,
    });
    const mine = await listOwnApplicationsWith(developer.client, {});
    expect(mine.ok && mine.value.items[0]).toMatchObject({
      problem: { title: "Fix checkout", state: { status: "open" } },
    });
  });
});
