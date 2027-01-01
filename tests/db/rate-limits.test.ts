import { describe, expect, it } from "vitest";
import { createProblemWith } from "../../src/features/03-problems/problems";
import { applyToProblemWith } from "../../src/features/04-applications/applications";
import {
  cancelJobWith,
  pickDeveloperWith,
} from "../../src/features/05-delivery/jobs";
import { reportWith } from "../../src/features/06-moderation/reports";
import { failed, postWithApplicants, problemFields } from "./delivery-setup";
import { member, raceAgainst, runSql } from "./stack";

const row = {
  title: "Limit",
  description: "Limit",
  done_when: "Limit",
  reward_usd: 1,
  category: "other",
  type: "task",
  priority: "low",
  expected_result: "Limit",
} as const;

const claims = (account: string) =>
  `set local request.jwt.claims = '{"sub":"${account}"}';`;

function seedProblems(businessId: string, count: number): string[] {
  return runSql(
    `insert into public.problems (business_id, title, description, done_when, reward_usd, category)
    select '${businessId}', 'Seed', 'Seed', 'Seed', 1, 'other' from generate_series(1, ${String(count)})
    returning id;`,
  ).split("\n");
}

describe("rate limits in the database", () => {
  it("stop a 31st problem in 24 hours, even a parallel one", async () => {
    const business = await member("business");
    const rows = Array.from({ length: 29 }, () => row);
    expect((await business.client.from("problems").insert(rows)).error).toBe(
      null,
    );
    const last = await raceAgainst(
      `${claims(business.id)}
      insert into public.problems (business_id, title, description, done_when, reward_usd, category, type, priority, expected_result)
      values ('${business.id}', 'Held', 'Held', 'Held', 1, 'other', 'task', 'low', 'Held');`,
      () => createProblemWith(business.client, problemFields),
    );
    expect(last).toEqual(failed("rate-limited"));
    expect((await business.client.from("problems").insert(row)).status).toBe(
      429,
    );
    runSql(
      `update public.problems set created_at = now() - interval '25 hours' where business_id = '${business.id}';`,
    );
    expect(
      await createProblemWith(business.client, problemFields),
    ).toMatchObject({ ok: true });
  });

  it("stop a 31st application in 24 hours, even a parallel one", async () => {
    const [business, developer] = await Promise.all([
      member("business"),
      member("developer"),
    ]);
    const [extra, held, ...ids] = seedProblems(business.id, 31);
    const applications = ids.map((id) => ({
      problem_id: id,
      message: "Me.",
      terms_version: 1,
    }));
    const sent = await developer.client
      .from("applications")
      .insert(applications);
    expect(sent.error).toBe(null);
    const last = await raceAgainst(
      `${claims(developer.id)}
      insert into public.applications (problem_id, developer_id, message, terms_version)
      values ('${held ?? ""}', '${developer.id}', 'Held', 1);`,
      () =>
        applyToProblemWith(developer.client, extra ?? "", {
          message: "Me.",
          termsVersion: 1,
        }),
    );
    expect(last).toEqual(failed("rate-limited"));
  });

  it("stop a pick and cancel loop, then parallel picks across problems", async () => {
    const [business, developer] = await Promise.all([
      member("business"),
      member("developer"),
    ]);
    const looped = await postWithApplicants(business, developer);
    const pick = (problem: string) =>
      pickDeveloperWith(business.client, problem, developer.id);
    for (let round = 0; round < 3; round += 1) {
      const job = await pick(looped);
      if (!job.ok) {
        throw new Error("Could not pick");
      }
      await cancelJobWith(business.client, job.value.id.value);
    }
    expect(await pick(looped)).toEqual(failed("rate-limited"));

    const [seeded, held, open] = [
      await postWithApplicants(business, developer),
      await postWithApplicants(business, developer),
      await postWithApplicants(business, developer),
    ];
    runSql(
      `insert into public.jobs (problem_id, business_id, developer_id, state, cancelled_at)
      select '${seeded}', '${business.id}', '${developer.id}', 'cancelled', now() from generate_series(1, 26);`,
    );
    const last = await raceAgainst(
      `${claims(business.id)}
      insert into public.jobs (problem_id, business_id, developer_id)
      values ('${held}', '${business.id}', '${developer.id}');`,
      () => pick(open),
    );
    expect(last).toEqual(failed("rate-limited"));
  });

  it("stop an 11th report in 24 hours, even a parallel one", async () => {
    const [business, developer] = await Promise.all([
      member("business"),
      member("developer"),
    ]);
    const report = (id: string) =>
      reportWith(developer.client, "problem", id, {
        reason: "spam",
        details: "Spam.",
      });
    const ids = seedProblems(business.id, 11);
    for (const id of ids.slice(0, 9)) {
      expect(await report(id)).toMatchObject({ ok: true });
    }
    const last = await raceAgainst(
      `${claims(developer.id)}
      insert into public.reports (reporter_id, problem_id, reason, details)
      values ('${developer.id}', '${ids[9] ?? ""}', 'spam', 'Held');`,
      () => report(ids[10] ?? ""),
    );
    expect(last).toEqual(failed("rate-limited"));
  });
});
