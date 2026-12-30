import { beforeAll, describe, expect, it } from "vitest";
import { getProblemWith } from "../../src/features/03-problems/problems";
import { listOwnApplicationsWith } from "../../src/features/04-applications/applications";
import {
  acceptWorkWith,
  cancelJobWith,
  confirmPaymentWith,
  getJobForProblemWith,
  getJobWith,
  listCompletedJobsWith,
  pickDeveloperWith,
  requestChangesWith,
  submitWorkWith,
} from "../../src/features/05-delivery/jobs";
import {
  failed,
  postWithApplicants,
  work,
  type Account,
} from "./delivery-setup";
import { member, runSql } from "./stack";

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

async function pick(problem: string, chosen: Account): Promise<string> {
  const made = await pickDeveloperWith(business.client, problem, chosen.id);
  if (!made.ok) {
    throw new Error("Could not pick a developer");
  }
  return made.value.id.value;
}

async function picked(): Promise<string> {
  return pick(await postWithApplicants(business, developer), developer);
}

async function submitted(): Promise<string> {
  const job = await picked();
  await submitWorkWith(developer.client, job, work(0));
  return job;
}

function expire(job: string, ago = "1 second"): void {
  runSql(
    `update public.jobs set deadline_at = now() - interval '${ago}' where id = '${job}';`,
  );
}

function hasFullWindow(job: string): boolean {
  const span = `select deadline_at - now() between interval '13 days 23 hours' and interval '14 days' from public.jobs where id = '${job}';`;
  return runSql(span) === "t";
}

function settle(): void {
  runSql(
    runSql("select command from cron.job where jobname = 'settle-jobs';"),
  );
}

const cancel = (job: string) => cancelJobWith(business.client, job);

const status = async (job: string) => {
  const found = await getJobWith(developer.client, job);
  return found.ok ? found.value.status : undefined;
};

describe("cancelling", () => {
  it("reopens the problem before any work so anyone can be picked", async () => {
    const problem = await postWithApplicants(business, developer, other);
    const first = await pick(problem, developer);
    expect(await cancelJobWith(developer.client, first)).toEqual(
      failed("forbidden"),
    );
    expect(await cancelJobWith(other.client, first)).toEqual(
      failed("not-found"),
    );
    expect(await cancel(first)).toMatchObject({
      value: { status: { state: "cancelled", delivery: null } },
    });
    expect(await getProblemWith(other.client, problem)).toMatchObject({
      value: { state: { status: "open" } },
    });
    expect(await submitWorkWith(developer.client, first, work(0))).toEqual(
      failed("invalid-state"),
    );
    expect(await cancel(first)).toEqual(failed("invalid-state"));

    await cancel(await pick(problem, other));
    const again = await pick(problem, developer);
    expect(
      await getJobForProblemWith(business.client, problem),
    ).toMatchObject({ value: { id: { value: again } } });
    expect(
      await listOwnApplicationsWith(developer.client, {}),
    ).toMatchObject({
      value: { items: [{ job: { id: { value: again }, cancelled: false } }] },
    });
  });

  it("waits 14 days after changes are requested", async () => {
    const job = await submitted();
    expect(await cancel(job)).toEqual(failed("invalid-state"));
    await requestChangesWith(business.client, job, {
      revision: 1,
      note: "Again.",
    });
    expect(await cancel(job)).toEqual(failed("invalid-state"));
    expire(job);
    expect(await status(job)).toMatchObject({ deadline: { passed: true } });
    await submitWorkWith(developer.client, job, work(1));
    expect(await cancel(job)).toEqual(failed("invalid-state"));

    await requestChangesWith(business.client, job, {
      revision: 2,
      note: "Once more.",
    });
    expire(job);
    expect(await cancel(job)).toMatchObject({
      value: {
        status: { state: "cancelled", delivery: { feedback: "Once more." } },
      },
    });
  });
});

describe("a deadline", () => {
  it("is 14 days of database time and runs on a schedule", async () => {
    const job = await submitted();
    expect(hasFullWindow(job)).toBe(true);
    settle();
    expect(await status(job)).toMatchObject({
      state: "submitted",
      deadline: { passed: false },
    });
    const schedule =
      "select schedule, active from cron.job where jobname = 'settle-jobs';";
    expect(runSql(schedule)).toBe("* * * * *|t");
  });

  it("accepts unreviewed work late with a full payment window", async () => {
    const job = await submitted();
    expire(job, "30 days");
    expect(
      await requestChangesWith(business.client, job, {
        revision: 1,
        note: "Late.",
      }),
    ).toEqual(failed("invalid-state"));
    expect(await acceptWorkWith(business.client, job, { revision: 1 })).toEqual(
      failed("invalid-state"),
    );
    settle();
    expect(await status(job)).toMatchObject({
      state: "accepted",
      paymentConfirmedBy: "nobody",
      deadline: { passed: false },
    });
    expect(hasFullWindow(job)).toBe(true);
  });

  it("completes accepted work as payment unconfirmed", async () => {
    const worker = await member("developer");
    const problem = await postWithApplicants(business, worker);
    const job = await pick(problem, worker);
    await submitWorkWith(worker.client, job, work(0));
    await acceptWorkWith(business.client, job, { revision: 1 });
    await confirmPaymentWith(business.client, job);
    expire(job);
    expect(await confirmPaymentWith(worker.client, job)).toEqual(
      failed("invalid-state"),
    );
    settle();
    expect(await getJobWith(worker.client, job)).toMatchObject({
      value: {
        status: { state: "completed", paymentConfirmedBy: "business" },
      },
    });
    expect(
      await listCompletedJobsWith(other.client, worker.id, {}),
    ).toMatchObject({ value: { items: [{ payment: "unconfirmed" }] } });
  });
});
