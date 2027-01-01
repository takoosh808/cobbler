import { beforeAll, describe, expect, it } from "vitest";
import {
  browseProblemsWith,
  closeProblemWith,
  createProblemWith,
  getProblemWith,
  listSentProblemsWith,
} from "../../src/features/03-problems/problems";
import { applyToProblemWith } from "../../src/features/04-applications/applications";
import {
  acceptWorkWith,
  cancelJobWith,
  confirmPaymentWith,
  getJobWith,
  listCancelledJobsWith,
  listCompletedJobsWith,
  requestChangesWith,
  submitWorkWith,
} from "../../src/features/05-delivery/jobs";
import {
  savePageWith,
  setPageVisibilityWith,
} from "../../src/features/07-public-pages/owning";
import {
  acceptOfferWith,
  refuseOfferWith,
} from "../../src/features/11-direct-jobs/offers";
import { failed, problemFields, work, type Account } from "./delivery-setup";
import { vendorWithPage } from "./page-images-setup";
import { member, runSql, unfinished, visitor } from "./stack";

let vendor: Awaited<ReturnType<typeof vendorWithPage>>;
let developer: Account;
let rival: Account;
let stranger: Account;

async function listed(): Promise<Account> {
  const account = await member("developer");
  await savePageWith(account.client, {
    trade: "data",
    about: "I tidy data.",
    startPriceUsd: "40",
  });
  await setPageVisibilityWith(account.client, true);
  return account;
}

const send = (to: Account, from: Account = vendor) =>
  createProblemWith(from.client, problemFields, to.id);

async function sent(to: Account, from: Account = vendor): Promise<string> {
  const made = await send(to, from);
  if (!made.ok) {
    throw new Error("Could not send a job");
  }
  return made.value.id.value;
}

async function accepted(problem: string, by: Account): Promise<string> {
  const job = await acceptOfferWith(by.client, problem);
  return job.ok ? job.value.value : "";
}

beforeAll(async () => {
  [vendor, developer, rival, stranger] = await Promise.all([
    vendorWithPage(),
    listed(),
    member("developer"),
    member("business"),
  ]);
});

const hidden = "Job sent to one developer";
describe("a job sent to one developer", () => {
  it("goes only from a vendor to a developer page that is on", async () => {
    expect(await send(rival)).toEqual(failed("not-found"));
    expect(await send(stranger)).toEqual(failed("not-found"));
    expect(await send(developer, rival)).toEqual(failed("forbidden"));
  });

  it("is read by the two parties and nobody else", async () => {
    const problem = await sent(developer);
    for (const party of [vendor, developer]) {
      expect(await getProblemWith(party.client, problem)).toMatchObject({
        value: { sentTo: { id: { value: developer.id }, refused: false } },
      });
    }
    const newcomer = await unfinished();
    for (const other of [rival, stranger, newcomer]) {
      const found = await other.client
        .from("problems")
        .select("id")
        .eq("id", problem);
      expect(found.data).toEqual([]);
    }
    const guest = visitor();
    const page = await guest.rpc("list_public_jobs", { page: vendor.pageId });
    expect(page.data?.map((job) => job.id)).not.toContain(problem);
    expect((await guest.rpc("read_public_job", { job: problem })).data).toEqual(
      [],
    );
    const open = await browseProblemsWith(developer.client, {});
    expect(
      open.ok && open.value.items.map((item) => item.id.value),
    ).not.toContain(problem);
    const waiting = await listSentProblemsWith(developer.client, {});
    expect(waiting.ok && waiting.value.items[0]?.id.value).toBe(problem);
  });

  it("is accepted or refused only by that developer", async () => {
    const problem = await sent(developer);
    for (const other of [vendor, rival]) {
      expect(await acceptOfferWith(other.client, problem)).toEqual(
        failed("not-found"),
      );
      expect(await refuseOfferWith(other.client, problem)).toEqual(
        failed("not-found"),
      );
    }
    for (const applicant of [developer, rival]) {
      expect(
        await applyToProblemWith(applicant.client, problem, {
          message: "Me.",
          termsVersion: 1,
        }),
      ).toEqual(failed("forbidden"));
    }
    const edited = await vendor.client
      .from("problems")
      .update({ title: "Changed" })
      .eq("id", problem);
    expect(edited.error?.code).toBe("23514");
    expect(await refuseOfferWith(developer.client, problem)).toEqual({
      ok: true,
      value: null,
    });
    expect(await acceptOfferWith(developer.client, problem)).toEqual(
      failed("closed"),
    );

    const withdrawn = await sent(developer);
    await closeProblemWith(vendor.client, withdrawn);
    expect(await acceptOfferWith(developer.client, withdrawn)).toEqual(
      failed("closed"),
    );
  });

  it("follows the job states and records it without its title", async () => {
    const other = await listed();
    const problem = await sent(other);
    const job = await accepted(problem, other);
    expect(await getJobWith(vendor.client, job)).toMatchObject({
      value: { direct: true, status: { state: "picked" } },
    });
    expect(await getJobWith(rival.client, job)).toEqual(failed("not-found"));
    const application = await rival.client
      .from("applications")
      .select("problem_id")
      .eq("problem_id", problem);
    expect(application.data).toEqual([]);
    await submitWorkWith(other.client, job, work(0));
    await requestChangesWith(vendor.client, job, { revision: 1, note: "No." });
    await submitWorkWith(other.client, job, work(1));
    await acceptWorkWith(vendor.client, job, { revision: 2 });
    await confirmPaymentWith(vendor.client, job);
    expect(await confirmPaymentWith(other.client, job)).toMatchObject({
      value: { status: { state: "completed" } },
    });
    expect(
      await listCompletedJobsWith(rival.client, other.id, {}),
    ).toMatchObject({
      value: { items: [{ title: hidden, problemId: null }] },
    });
  });

  it("stays closed after a cancellation, recorded without its title", async () => {
    const other = await listed();
    const problem = await sent(other);
    const job = await accepted(problem, other);
    await submitWorkWith(other.client, job, work(0));
    await requestChangesWith(vendor.client, job, { revision: 1, note: "No." });
    runSql(
      `update public.jobs set deadline_at = now() - interval '1 second' where id = '${job}';`,
    );
    await cancelJobWith(vendor.client, job);
    expect(await getProblemWith(other.client, problem)).toMatchObject({
      value: { state: { status: "closed", taken: false } },
    });
    expect(
      await listCancelledJobsWith(rival.client, vendor.id, {}),
    ).toMatchObject({
      value: { items: [{ title: hidden }] },
    });

    runSql(`delete from auth.users where id = '${other.id}';`);
    expect(
      runSql(`select count(*) from public.problems where id = '${problem}';`),
    ).toBe("0");
  });
});
