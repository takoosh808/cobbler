import { beforeAll, describe, expect, it } from "vitest";
import { getProblemWith } from "../../src/features/03-problems/problems";
import {
  applyToProblemWith,
  listOwnApplicationsWith,
} from "../../src/features/04-applications/applications";
import {
  acceptWorkWith,
  confirmPaymentWith,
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
import { member, raceAgainst, runSql } from "./stack";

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

async function picked(): Promise<string> {
  const problem = await postWithApplicants(business, developer);
  const made = await pickDeveloperWith(business.client, problem, developer.id);
  if (!made.ok) {
    throw new Error("Could not pick a developer");
  }
  return made.value.id.value;
}

async function reviewSteps(job: string, revision = 1) {
  const results = await Promise.all([
    requestChangesWith(business.client, job, { revision, note: "Again." }),
    acceptWorkWith(business.client, job, { revision }),
    confirmPaymentWith(business.client, job),
  ]);
  return results.map((result) => (result.ok ? "ok" : result.error.code));
}

const refused = "invalid-state";
const allRefused = [refused, refused, refused];

describe("picking", () => {
  it("is for the owner, one applicant, once, and ends applications", async () => {
    const problem = await postWithApplicants(business, developer, other);
    const late = await member("developer");
    const pick = (account: Account, id: string) =>
      pickDeveloperWith(account.client, problem, id);

    expect(await pick(rival, developer.id)).toEqual(failed("not-found"));
    expect(await pick(developer, developer.id)).toEqual(failed("not-found"));
    expect(await pick(business, late.id)).toEqual(failed("not-an-applicant"));
    const second = await raceAgainst(
      `select set_config('request.jwt.claims', json_build_object('sub', user_id, 'session_id', id)::text, true) from auth.sessions where user_id = '${business.id}' limit 1;
      select public.pick_developer('${problem}', '${developer.id}');`,
      () => pick(business, other.id),
    );
    expect(second).toEqual(failed("problem-closed"));
    expect(
      await applyToProblemWith(late.client, problem, {
        message: "Me.",
        termsVersion: 1,
      }),
    ).toEqual(failed("problem-closed"));
    expect(await getProblemWith(late.client, problem)).toMatchObject({
      value: { state: { status: "closed", taken: true } },
    });
  });
});

describe("a job", () => {
  it("moves only forward, by the right party, on what they saw", async () => {
    const job = await picked();
    expect(await submitWorkWith(business.client, job, work(0))).toEqual(
      failed("forbidden"),
    );
    for (const stranger of [rival, other]) {
      expect(await submitWorkWith(stranger.client, job, work(0))).toEqual(
        failed("not-found"),
      );
    }
    expect(await reviewSteps(job)).toEqual(allRefused);

    expect(await submitWorkWith(developer.client, job, work(0))).toMatchObject({
      value: { status: { state: "submitted", submission: { revision: 1 } } },
    });
    expect(await submitWorkWith(developer.client, job, work(1))).toEqual(
      failed(refused),
    );
    expect(await confirmPaymentWith(developer.client, job)).toEqual(
      failed(refused),
    );
    expect(
      await acceptWorkWith(developer.client, job, { revision: 1 }),
    ).toEqual(failed("forbidden"));
    expect(
      await requestChangesWith(business.client, job, {
        revision: 1,
        note: "Fix the total.",
      }),
    ).toMatchObject({
      value: {
        status: { state: "changes-requested", feedback: "Fix the total." },
      },
    });
    expect(await reviewSteps(job)).toEqual(allRefused);

    expect(await submitWorkWith(developer.client, job, work(0))).toEqual(
      failed(refused),
    );
    await submitWorkWith(developer.client, job, work(1));
    expect(await acceptWorkWith(business.client, job, { revision: 1 })).toEqual(
      failed(refused),
    );
    expect(
      await requestChangesWith(business.client, job, {
        revision: 1,
        note: "Old round.",
      }),
    ).toEqual(failed(refused));
    expect(
      await acceptWorkWith(business.client, job, { revision: 2 }),
    ).toMatchObject({
      value: {
        status: { state: "accepted", paymentConfirmedBy: "nobody" },
      },
    });
    expect(await submitWorkWith(developer.client, job, work(2))).toEqual(
      failed(refused),
    );
    expect((await reviewSteps(job, 2)).slice(0, 2)).toEqual([refused, refused]);
  });

  it("completes and shows only after both sides confirm", async () => {
    const job = await picked();
    await submitWorkWith(developer.client, job, work(0));
    await acceptWorkWith(business.client, job, { revision: 1 });
    const record = () =>
      listCompletedJobsWith(rival.client, developer.id, {});

    expect(await confirmPaymentWith(developer.client, job)).toMatchObject({
      value: { status: { paymentConfirmedBy: "developer" } },
    });
    expect(await confirmPaymentWith(developer.client, job)).toEqual(
      failed(refused),
    );
    expect(await record()).toMatchObject({ value: { items: [] } });
    expect(await confirmPaymentWith(business.client, job)).toMatchObject({
      value: { status: { state: "completed" } },
    });
    const mine = await listOwnApplicationsWith(developer.client, {});
    expect(mine.ok && mine.value.items[0]?.job?.completed).toBe(true);
    runSql(
      `update public.problems set title = 'Renamed' where id = (select problem_id from public.jobs where id = '${job}');`,
    );
    expect(await record()).toMatchObject({
      value: {
        items: [
          { title: "Fix checkout", rewardUsd: 50, payment: "confirmed" },
        ],
      },
    });
    expect(await reviewSteps(job)).toEqual(allRefused);
    expect(await submitWorkWith(developer.client, job, work(1))).toEqual(
      failed(refused),
    );
  });

  it("completes when both sides confirm at the same moment", async () => {
    const job = await picked();
    await submitWorkWith(developer.client, job, work(0));
    await acceptWorkWith(business.client, job, { revision: 1 });
    const second = await raceAgainst(
      `update public.jobs set business_confirmed_at = now() where id = '${job}';`,
      () => confirmPaymentWith(developer.client, job),
    );
    expect(second).toMatchObject({
      value: { status: { state: "completed" } },
    });
  });
});
