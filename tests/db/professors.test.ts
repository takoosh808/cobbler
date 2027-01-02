import { beforeAll, describe, expect, it } from "vitest";
import {
  createProblemWith,
  getProblemWith,
} from "../../src/features/03-problems/problems";
import { saveLatest } from "./delivery-setup";
import { applyToProblemWith } from "../../src/features/04-applications/applications";
import {
  acceptWorkWith,
  confirmPaymentWith,
  listCompletedJobsWith,
  pickDeveloperWith,
  submitWorkWith,
} from "../../src/features/05-delivery/jobs";
import {
  getProfessorStatusWith,
  requestProfessorWith,
} from "../../src/features/09-professors/professors";
import { failed, problemFields, work, type Account } from "./delivery-setup";
import { administrator, member, runSql } from "./stack";

let professor: Account;
let developer: Account;

const unpaid = { ...problemFields, rewardUsd: null };

const status = (account: Account) => getProfessorStatusWith(account.client);

function approve(account: Account) {
  runSql(
    `update public.professors set approved_at = now() where account_id = '${account.id}';`,
  );
}

beforeAll(async () => {
  [professor, developer] = await Promise.all([
    member("business"),
    member("developer"),
  ]);
});

async function post(): Promise<string> {
  const made = await createProblemWith(professor.client, unpaid);
  if (!made.ok) {
    throw new Error("Could not post an unpaid job");
  }
  return made.value.id.value;
}

async function submitted(): Promise<string> {
  const problem = await post();
  await applyToProblemWith(developer.client, problem, {
    message: "Me.",
    termsVersion: 1,
  });
  const picked = await pickDeveloperWith(
    professor.client,
    problem,
    developer.id,
  );
  const job = picked.ok ? picked.value.id.value : "";
  await submitWorkWith(developer.client, job, work(0));
  return job;
}

const record = (job: string) =>
  runSql(
    `select concat_ws('|', jobs.state, completed.payment_confirmed, completed.reward_usd is null)
    from public.jobs join public.completed_jobs as completed using (problem_id)
    where jobs.id = '${job}';`,
  );

describe("professors", () => {
  it("are approved only by the site owner", async () => {
    expect(await createProblemWith(professor.client, unpaid)).toEqual(
      failed("not-professor"),
    );
    const request = { details: "State college, web course." };
    expect(await requestProfessorWith(developer.client, request)).toEqual(
      failed("forbidden"),
    );
    expect(await requestProfessorWith(professor.client, request)).toEqual({
      ok: true,
      value: null,
    });
    const table = () => professor.client.from("professors");
    const now = new Date().toISOString();
    for (const attempt of [
      await table().update({ approved_at: now }).eq("account_id", professor.id),
      await table().delete().eq("account_id", professor.id),
      await developer.client
        .from("professors")
        .insert({ details: "x", approved_at: now }),
    ]) {
      expect(attempt.error?.code).toBe("42501");
    }
    const others = await developer.client.from("professors").select("*");
    expect(others.data).toEqual([]);
    expect(await status(professor)).toEqual({ ok: true, value: "waiting" });
    approve(professor);
    expect(await status(professor)).toEqual({ ok: true, value: "approved" });
  });

  it("post jobs with no pay that finish without a payment step", async () => {
    const job = await submitted();
    expect(
      await acceptWorkWith(professor.client, job, { revision: 1 }),
    ).toMatchObject({
      value: {
        rewardUsd: null,
        status: { state: "completed", paymentConfirmedBy: "not-applicable" },
      },
    });
    for (const account of [professor, developer]) {
      expect(await confirmPaymentWith(account.client, job)).toEqual(
        failed("invalid-state"),
      );
    }
    expect(record(job)).toBe("completed|f|t");
    expect(
      await listCompletedJobsWith(developer.client, developer.id, {}),
    ).toMatchObject({
      value: { items: [{ rewardUsd: null, payment: "none" }] },
    });

    const late = await submitted();
    runSql(
      `update public.jobs set deadline_at = now() - interval '1 second' where id = '${late}';
      select public.settle_jobs();`,
    );
    expect(record(late)).toBe("completed|f|t");
  });

  it("lose the open unpaid jobs and the right to post when removed", async () => {
    const continuing = await submitted();
    await submitted();
    const open = await post();
    const paid = await createProblemWith(professor.client, problemFields);
    const paidId = paid.ok ? paid.value.id.value : "";
    runSql(
      `delete from public.professors where account_id = '${professor.id}';`,
    );
    expect(await getProblemWith(developer.client, open)).toMatchObject({
      value: { state: { status: "closed" } },
    });
    expect(await saveLatest(professor, paidId, unpaid)).toEqual(
      failed("not-professor"),
    );
    expect(
      await acceptWorkWith(professor.client, continuing, { revision: 1 }),
    ).toMatchObject({ value: { status: { state: "completed" } } });
    const leaver = await administrator().auth.admin.deleteUser(developer.id);
    expect(leaver.error).toBe(null);
    expect(
      runSql(
        `select bool_and(closed_at is not null) from public.problems where business_id = '${professor.id}' and reward_usd is null;`,
      ),
    ).toBe("t");
    await requestProfessorWith(professor.client, { details: "Again." });
    approve(professor);
    await post();
    const removed = await administrator().auth.admin.deleteUser(professor.id);
    expect(removed.error).toBe(null);
  });
});
