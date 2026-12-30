import { describe, expect, it } from "vitest";
import {
  acceptWorkWith,
  getJobForProblemWith,
  pickDeveloperWith,
  submitWorkWith,
} from "../../src/features/05-delivery/jobs";
import { postWithApplicants, work, type Account } from "./delivery-setup";
import { member, runSql, unfinished } from "./stack";

async function pickedJob(business: Account, developer: Account) {
  const problem = await postWithApplicants(business, developer);
  const made = await pickDeveloperWith(business.client, problem, developer.id);
  if (!made.ok) {
    throw new Error("Could not pick a developer");
  }
  return made.value.id.value;
}

describe("a revoked session", () => {
  it("cannot take any step its account otherwise could", async () => {
    const [business, developer] = await Promise.all([
      member("business"),
      member("developer"),
    ]);
    const open = await postWithApplicants(business, developer);
    const picked = await pickedJob(business, developer);
    const submitted = await pickedJob(business, developer);
    await submitWorkWith(developer.client, submitted, work(0));
    const accepted = await pickedJob(business, developer);
    await submitWorkWith(developer.client, accepted, work(0));
    await acceptWorkWith(business.client, accepted, { revision: 1 });
    runSql(
      `delete from auth.sessions where user_id in ('${business.id}', '${developer.id}');`,
    );

    const seen = { target_job: submitted, seen_revision: 1 };
    const results = [
      await business.client.rpc("pick_developer", {
        target_problem: open,
        target_developer: developer.id,
      }),
      await developer.client.rpc("submit_work", {
        target_job: picked,
        seen_revision: 0,
        link: "https://example.com",
        notes: "Done.",
      }),
      await business.client.rpc("request_changes", { ...seen, note: "Again." }),
      await business.client.rpc("accept_work", seen),
      await business.client.rpc("confirm_payment", { target_job: accepted }),
      await business.client.rpc("cancel_job", { target_job: picked }),
    ];
    expect(results.map((result) => result.error?.code)).toEqual(
      Array(6).fill("42501"),
    );
  });
});

describe("job tables", () => {
  it("cannot be written directly or reached without an account", async () => {
    const [business, developer, other] = await Promise.all([
      member("business"),
      member("developer"),
      member("developer"),
    ]);
    const job = await pickedJob(business, developer);
    for (const account of [business, developer]) {
      const table = account.client.from("jobs");
      const results = [
        await table.update({ state: "accepted" }).eq("id", job),
        await table.delete().eq("id", job),
        await account.client.from("completed_jobs").insert({
          problem_id: crypto.randomUUID(),
          business_id: account.id,
          developer_id: account.id,
          payment_confirmed: true,
          title: "Forged",
          business_name: "Forged",
          developer_name: "Forged",
          reward_usd: 1,
        }),
        await account.client.from("cancelled_jobs").insert({
          business_id: account.id,
          business_name: "Forged",
          title: "Forged",
          cancelled_at: new Date().toISOString(),
        }),
        await account.client.from("cancelled_jobs").delete().neq("title", ""),
        await account.client.rpc("settle_jobs"),
        await account.client.rpc("refuse_job_change", { target_job: job }),
      ];
      expect(results.map((result) => result.error?.code)).toEqual(
        Array(7).fill("42501"),
      );
    }
    const pending = await unfinished();
    const direct = await pending.client.rpc("confirm_payment", {
      target_job: job,
    });
    expect(direct.error?.code).toBe("42501");
    const hidden = await pending.client.from("jobs").select("id");
    expect(hidden.data).toEqual([]);
    runSql(
      `insert into public.cancelled_jobs (business_id, title, cancelled_at) values ('${business.id}', 'Recorded', now());`,
    );
    const record = await pending.client.from("cancelled_jobs").select("id");
    expect(record.data).toEqual([]);
    expect(await getJobForProblemWith(other.client, job)).toEqual({
      ok: true,
      value: null,
    });
  });
});
