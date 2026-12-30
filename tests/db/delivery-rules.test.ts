import { beforeAll, describe, expect, it } from "vitest";
import { updateProblemWith } from "../../src/features/03-problems/problems";
import {
  getJobForProblemWith,
  getJobWith,
  listCompletedJobsWith,
  listOwnJobsWith,
  pickDeveloperWith,
} from "../../src/features/05-delivery/jobs";
import {
  failed,
  post,
  postWithApplicants,
  problemFields,
  raceAgainst,
  type Account,
} from "./delivery-setup";
import { member, runSql, unfinished } from "./stack";

let business: Account;
let developer: Account;
let other: Account;

beforeAll(async () => {
  [business, developer, other] = await Promise.all([
    member("business"),
    member("developer"),
    member("developer"),
  ]);
});

describe("problem terms", () => {
  const edit = (id: string, change: object) =>
    updateProblemWith(business.client, id, { ...problemFields, ...change });

  it("lock reward and done-when once someone has applied", async () => {
    const id = await post(business);
    expect(await edit(id, { rewardUsd: 60 })).toMatchObject({ ok: true });
    await business.client
      .from("problems")
      .update({ reward_usd: 50 })
      .eq("id", id);
    await developer.client
      .from("applications")
      .insert({ problem_id: id, message: "Me." });

    expect(await edit(id, { rewardUsd: 1 })).toEqual(failed("terms-locked"));
    expect(await edit(id, { doneWhen: "More." })).toEqual(
      failed("terms-locked"),
    );
    expect(await edit(id, { title: "Clearer title" })).toMatchObject({
      ok: true,
    });
    const direct = await business.client
      .from("problems")
      .update({ reward_usd: 1 })
      .eq("id", id);
    expect(direct.status).toBe(423);
  });

  it("stay as applied to when an edit races the application", async () => {
    const id = await post(business);
    const edited = await raceAgainst(
      `insert into public.applications (problem_id, developer_id, message) values ('${id}', '${developer.id}', 'Me.');`,
      () => edit(id, { rewardUsd: 1 }),
    );
    expect(edited).toEqual(failed("terms-locked"));
  });
});

describe("delivered work", () => {
  it("is held to the text rules by the database", async () => {
    const problem = await postWithApplicants(business, developer);
    const made = await pickDeveloperWith(
      business.client,
      problem,
      developer.id,
    );
    const job = made.ok ? made.value.id.value : "";
    const good = { link: "https://example.com", notes: "Done." };
    const codes: (string | undefined)[] = [];
    for (const change of [
      { link: "http://example.com" },
      { link: `https://example.com/${"a".repeat(481)}` },
      { notes: "" },
      { notes: "a\u202eb" },
      { notes: "a".repeat(2001) },
    ]) {
      const { error } = await developer.client.rpc("submit_work", {
        target_job: job,
        ...good,
        ...change,
      });
      codes.push(error?.code);
    }
    expect(codes).toEqual(Array(5).fill("23514"));

    for (const account of [other, await member("business")]) {
      expect(await getJobWith(account.client, job)).toEqual(
        failed("not-found"),
      );
      const rows = await account.client.from("jobs").select("id").eq("id", job);
      expect(rows.data).toEqual([]);
    }
  });
});

describe("job tables", () => {
  it("cannot be written directly or reached without an account", async () => {
    const problem = await postWithApplicants(business, developer);
    const made = await pickDeveloperWith(
      business.client,
      problem,
      developer.id,
    );
    const job = made.ok ? made.value.id.value : "";
    for (const account of [business, developer]) {
      const table = account.client.from("jobs");
      const results = [
        await table.update({ state: "accepted" }).eq("id", job),
        await table.delete().eq("id", job),
        await account.client.from("completed_jobs").insert({
          problem_id: crypto.randomUUID(),
          business_id: account.id,
          developer_id: account.id,
        }),
        await account.client.rpc("refuse_job_change", { target_job: job }),
      ];
      expect(results.map((result) => result.error?.code)).toEqual(
        Array(4).fill("42501"),
      );
    }
    const pending = await unfinished();
    const direct = await pending.client.rpc("confirm_payment", {
      target_job: job,
    });
    expect(direct.error?.code).toBe("42501");
    const hidden = await pending.client.from("jobs").select("id");
    expect(hidden.data).toEqual([]);
    expect(await getJobForProblemWith(other.client, problem)).toEqual({
      ok: true,
      value: null,
    });
  });
});

describe("job lists", () => {
  it("page through your own jobs and completed work", async () => {
    const [owner, worker] = await Promise.all([
      member("business"),
      member("developer"),
    ]);
    runSql(`
      create temporary table posted as
      with made as (
        insert into public.problems (business_id, title, description, done_when, reward_usd, category)
        select '${owner.id}', 'Job ' || n, 'Paged', 'Paged', 1, 'other' from generate_series(1, 21) as n
        returning id, ordinal
      ) select * from made;
      insert into public.applications (problem_id, developer_id, message)
        select id, '${worker.id}', 'Mine' from posted;
      insert into public.jobs (problem_id, business_id, developer_id, state, revision,
        submission_link, submission_notes, business_confirmed_at, developer_confirmed_at, completed_at)
        select id, '${owner.id}', '${worker.id}', 'completed', 1,
          'https://example.com', 'Done', now(), now(), now() from posted order by ordinal;
      insert into public.completed_jobs (problem_id, business_id, developer_id)
        select id, '${owner.id}', '${worker.id}' from posted order by ordinal;`);

    const lists = [
      (after?: string) => listOwnJobsWith(owner.client, { after }),
      (after?: string) => listOwnJobsWith(worker.client, { after }),
      (after?: string) =>
        listCompletedJobsWith(other.client, worker.id, { after }),
    ];
    for (const list of lists) {
      const first = await list();
      if (!first.ok || first.value.next === null) {
        throw new Error("Expected a second page");
      }
      expect(first.value.items).toHaveLength(20);
      expect(await list(first.value.next)).toMatchObject({
        value: { items: [{ title: "Job 1" }], next: null },
      });
    }
  });
});
