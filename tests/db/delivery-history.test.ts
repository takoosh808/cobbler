import { describe, expect, it } from "vitest";
import {
  acceptWorkWith,
  cancelJobWith,
  confirmPaymentWith,
  getJobWith,
  listCancelledJobsWith,
  listCompletedJobsWith,
  pickDeveloperWith,
  requestChangesWith,
  submitWorkWith,
  summarizeCancellationsWith,
} from "../../src/features/05-delivery/jobs";
import { postWithApplicants, work, type Account } from "./delivery-setup";
import { member, runSql } from "./stack";

describe("a cancellation", () => {
  it("is recorded only after submitted work, under the picked title", async () => {
    const [business, developer, other] = await Promise.all([
      member("business"),
      member("developer"),
      member("developer"),
    ]);
    const problem = await postWithApplicants(business, developer, other);
    const pick = async () => {
      const made = await pickDeveloperWith(
        business.client,
        problem,
        developer.id,
      );
      return made.ok ? made.value.id.value : "";
    };
    const record = () => listCancelledJobsWith(other.client, business.id, {});

    const seen = (viewer: Account) =>
      summarizeCancellationsWith(viewer.client, problem, business.id);

    const unstarted = await pick();
    await cancelJobWith(business.client, unstarted);
    expect(await record()).toMatchObject({ value: { items: [] } });
    expect(await seen(developer)).toMatchObject({
      value: {
        count: 0,
        onThisProblem: false,
        ownCancelledJobId: { value: unstarted },
      },
    });

    const job = await pick();
    await submitWorkWith(developer.client, job, work(0));
    await requestChangesWith(business.client, job, {
      revision: 1,
      note: "No.",
    });
    runSql(
      `update public.jobs set deadline_at = now() - interval '1 second' where id = '${job}';`,
    );
    await cancelJobWith(business.client, job);
    await business.client
      .from("problems")
      .update({ title: "Renamed" })
      .eq("id", problem);

    expect(await record()).toMatchObject({
      value: { items: [{ title: "Fix checkout" }] },
    });
    expect(await seen(other)).toEqual({
      ok: true,
      value: { count: 1, onThisProblem: true, ownCancelledJobId: null },
    });
    expect(await getJobWith(developer.client, job)).toMatchObject({
      value: { title: "Fix checkout" },
    });
  });
});

describe("a completed job record", () => {
  it("keeps the vendor name from completion after a rename", async () => {
    const [business, developer] = await Promise.all([
      member("business"),
      member("developer"),
    ]);
    const problem = await postWithApplicants(business, developer);
    const made = await pickDeveloperWith(
      business.client,
      problem,
      developer.id,
    );
    const job = made.ok ? made.value.id.value : "";
    await submitWorkWith(developer.client, job, work(0));
    await acceptWorkWith(business.client, job, { revision: 1 });
    await confirmPaymentWith(business.client, job);
    await confirmPaymentWith(developer.client, job);

    const renamed = await business.client
      .from("profiles")
      .update({ display_name: "Microsoft" })
      .eq("id", business.id);
    expect(renamed.error).toBe(null);

    expect(
      await listCompletedJobsWith(developer.client, developer.id, {}),
    ).toMatchObject({ value: { items: [{ businessName: "business" }] } });
  });
});
