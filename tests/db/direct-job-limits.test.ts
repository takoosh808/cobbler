import { describe, expect, it } from "vitest";
import { createProblemWith } from "../../src/features/03-problems/problems";
import {
  savePageWith,
  setPageVisibilityWith,
} from "../../src/features/07-public-pages/owning";
import { failed, problemFields, type Account } from "./delivery-setup";
import { member, runSql } from "./stack";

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

describe("the limit on sent jobs", () => {
  it("holds for each developer and in total", async () => {
    const sender = await member("business");
    const send = (to: Account) =>
      createProblemWith(sender.client, problemFields, to.id);
    const [first, second, third, fourth] = await Promise.all([
      listed(),
      listed(),
      listed(),
      listed(),
    ]);
    for (const to of [first, first, first, second, second, second, third]) {
      expect(await send(to)).toMatchObject({ ok: true });
    }
    expect(await send(first)).toEqual(failed("rate-limited"));
    for (const to of [third, third, fourth]) {
      expect(await send(to)).toMatchObject({ ok: true });
    }
    expect(await send(fourth)).toEqual(failed("rate-limited"));
    runSql(
      `update public.problems set created_at = now() - interval '25 hours' where business_id = '${sender.id}';`,
    );
    expect(await send(first)).toMatchObject({ ok: true });
  });
});
