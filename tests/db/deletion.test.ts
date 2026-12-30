import { describe, expect, it } from "vitest";
import {
  acceptWorkWith,
  cancelJobWith,
  confirmPaymentWith,
  listCompletedJobsWith,
  pickDeveloperWith,
  requestChangesWith,
  submitWorkWith,
} from "../../src/features/05-delivery/jobs";
import { reportWith } from "../../src/features/06-moderation/reports";
import { postWithApplicants, work, type Account } from "./delivery-setup";
import { administrator, member, runSql } from "./stack";

async function history() {
  const [business, developer] = await Promise.all([
    member("business"),
    member("developer"),
  ]);
  const picked = async () => {
    const problem = await postWithApplicants(business, developer);
    const made = await pickDeveloperWith(
      business.client,
      problem,
      developer.id,
    );
    const job = made.ok ? made.value.id.value : "";
    await submitWorkWith(developer.client, job, work(0));
    return { problem, job };
  };

  const done = await picked();
  await acceptWorkWith(business.client, done.job, { revision: 1 });
  await confirmPaymentWith(business.client, done.job);
  await confirmPaymentWith(developer.client, done.job);

  const dropped = await picked();
  await requestChangesWith(business.client, dropped.job, {
    revision: 1,
    note: "No.",
  });
  runSql(
    `update public.jobs set deadline_at = now() - interval '1 second' where id = '${dropped.job}';`,
  );
  await cancelJobWith(business.client, dropped.job);

  const mark = crypto.randomUUID();
  const report = (from: Account, kind: string, target: string) =>
    reportWith(from.client, kind, target, { reason: "scam", details: mark });
  await report(developer, "problem", done.problem);
  await report(developer, "account", business.id);
  await report(business, "account", developer.id);

  const records = () =>
    runSql(
      `select concat_ws('|', target_kind, reporter_name, target_name, target_title, num_nonnulls(reporter_id), num_nonnulls(problem_id, account_id))
      from public.reports where details = '${mark}' order by created_at;`,
    ).split("\n");
  return { business, developer, done, records };
}

async function remove(account: Account) {
  const { error } = await administrator().auth.admin.deleteUser(account.id);
  expect(error).toBe(null);
}

describe("deleting an account", () => {
  it("keeps a developer's record and reports when the business goes", async () => {
    const { business, developer, records } = await history();
    const cancellation = (where: string) =>
      runSql(
        `select concat_ws('|', id, business_name, title, num_nonnulls(business_id, problem_id))
        from public.cancelled_jobs where ${where};`,
      );
    const [id = "", ...kept] = cancellation(
      `business_id = '${business.id}'`,
    ).split("|");
    expect(kept).toEqual(["business", "Fix checkout", "2"]);

    await remove(business);

    expect(
      await listCompletedJobsWith(developer.client, developer.id, {}),
    ).toMatchObject({
      value: {
        items: [
          {
            problemId: null,
            businessId: null,
            businessName: "business",
            title: "Fix checkout",
            rewardUsd: 50,
            payment: "confirmed",
          },
        ],
      },
    });
    expect(cancellation(`id = '${id}'`)).toBe(
      `${id}|business|Fix checkout|0`,
    );
    expect(records()).toEqual([
      "problem|developer|business|Fix checkout|1|0",
      "account|developer|business|1|0",
      "account|business|developer|0|1",
    ]);
  });

  it("keeps a business's record and reports when the developer goes", async () => {
    const { developer, done, records } = await history();

    await remove(developer);

    expect(
      runSql(
        `select concat_ws('|', business_name, developer_name, title, num_nonnulls(developer_id), num_nonnulls(business_id, problem_id))
        from public.completed_jobs where problem_id = '${done.problem}';`,
      ),
    ).toBe("business|developer|Fix checkout|0|2");
    expect(records()).toEqual([
      "problem|developer|business|Fix checkout|0|1",
      "account|developer|business|0|1",
      "account|business|developer|1|0",
    ]);
  });

  it("keeps accepted work on record and frees an open job", async () => {
    const [business, developer, other] = await Promise.all([
      member("business"),
      member("developer"),
      member("business"),
    ]);
    const pick = async (owner: Account) => {
      const problem = await postWithApplicants(owner, developer);
      const made = await pickDeveloperWith(owner.client, problem, developer.id);
      return { problem, job: made.ok ? made.value.id.value : "" };
    };
    const accepted = await pick(business);
    await submitWorkWith(developer.client, accepted.job, work(0));
    await acceptWorkWith(business.client, accepted.job, { revision: 1 });
    const open = await pick(other);

    await remove(business);
    expect(
      await listCompletedJobsWith(developer.client, developer.id, {}),
    ).toMatchObject({
      value: {
        items: [{ businessName: "business", payment: "unconfirmed" }],
      },
    });

    await remove(developer);
    expect(
      runSql(
        `select concat_ws('|', taken, closed_at is null) from public.problems where id = '${open.problem}';`,
      ),
    ).toBe("f|t");
  });
});
