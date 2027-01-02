import { describe, expect, it } from "vitest";
import { problemBadge } from "../../src/features/03-problems/problem-badge";
import {
  createProblemWith,
  listOwnProblemsWith,
  listSentProblemsWith,
} from "../../src/features/03-problems/problems";
import {
  acceptWorkWith,
  confirmPaymentWith,
  submitWorkWith,
} from "../../src/features/05-delivery/jobs";
import {
  savePageWith,
  setPageVisibilityWith,
} from "../../src/features/07-public-pages/owning";
import { acceptOfferWith } from "../../src/features/11-direct-jobs/offers";
import { problemFields, work } from "./delivery-setup";
import { member } from "./stack";

describe("the lists that show a sent job", () => {
  it("label it with the state of its job", async () => {
    const [vendor, developer] = await Promise.all([
      member("business"),
      member("developer"),
    ]);
    await savePageWith(developer.client, {
      trade: "data",
      about: "I tidy data.",
      startPriceUsd: "40",
    });
    await setPageVisibilityWith(developer.client, true);
    const made = await createProblemWith(
      vendor.client,
      problemFields,
      developer.id,
    );
    const problem = made.ok ? made.value.id.value : "";
    const labels = async () =>
      (
        await Promise.all([
          listOwnProblemsWith(vendor.client, {}),
          listSentProblemsWith(developer.client, {}),
        ])
      ).map((list) => list.ok && list.value.items.map(problemBadge));

    const accepted = await acceptOfferWith(developer.client, problem);
    const job = accepted.ok ? accepted.value.value : "";
    const started = [{ tone: "pending", label: "Work not submitted" }];
    expect(await labels()).toEqual([started, started]);

    await submitWorkWith(developer.client, job, work(0));
    await acceptWorkWith(vendor.client, job, { revision: 1 });
    await confirmPaymentWith(vendor.client, job);
    await confirmPaymentWith(developer.client, job);
    const done = [{ tone: "open", label: "Completed" }];
    expect(await labels()).toEqual([done, done]);
  });
});
