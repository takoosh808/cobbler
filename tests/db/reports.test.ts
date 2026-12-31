import { beforeAll, describe, expect, it } from "vitest";
import { reportWith } from "../../src/features/06-moderation/reports";
import { failed, post, type Account } from "./delivery-setup";
import { member, runSql, unfinished, visitor } from "./stack";

let business: Account;
let developer: Account;
let problem: string;

const input = { reason: "scam", details: "Asks for money first." };

beforeAll(async () => {
  [business, developer] = await Promise.all([
    member("business"),
    member("developer"),
  ]);
  problem = await post(business);
});

describe("reporting", () => {
  it("takes one open report of each target from each account", async () => {
    const first = () =>
      reportWith(developer.client, "problem", problem, input);
    expect(await first()).toEqual({ ok: true, value: null });
    expect(await first()).toEqual(failed("already-reported"));
    expect(
      await reportWith(developer.client, "account", business.id, input),
    ).toEqual({ ok: true, value: null });
    runSql(
      `update public.reports set resolved_at = now() where reporter_id = '${developer.id}';`,
    );
    expect(await first()).toEqual({ ok: true, value: null });
  });

  it("refuses your own targets, unknown targets and other callers", async () => {
    for (const [kind, id] of [
      ["problem", problem],
      ["account", business.id],
    ]) {
      expect(await reportWith(business.client, kind, id, input)).toEqual(
        failed("forbidden"),
      );
    }
    expect(
      await reportWith(developer.client, "account", crypto.randomUUID(), input),
    ).toEqual(failed("not-found"));
    expect(await reportWith(visitor(), "problem", problem, input)).toEqual(
      failed("unauthenticated"),
    );
    const pending = await unfinished();
    for (const client of [pending.client, visitor()]) {
      const direct = await client
        .from("reports")
        .insert({ problem_id: problem, reason: "spam", details: "Spam." });
      expect(direct.error?.code).toBe("42501");
    }
  });

  it("cannot be read, changed, forged or stored unchecked", async () => {
    const row = { account_id: developer.id, reason: "other" as const };
    const table = () => business.client.from("reports");
    for (const account of [business, developer]) {
      const read = await account.client.from("reports").select("details");
      expect(read.error?.code).toBe("42501");
    }
    expect((await visitor().from("reports").select("id")).error?.code).toBe(
      "42501",
    );
    const echoed = await table()
      .insert({ ...row, details: "Echo." })
      .select("id");
    expect(echoed.error?.code).toBe("42501");
    const forged = await table().insert({
      ...row,
      reporter_id: developer.id,
      details: "Forged.",
    });
    expect(forged.error?.code).toBe("42501");
    const resolved = await table().update({ resolved_at: null }).eq("account_id", developer.id);
    expect(resolved.error?.code).toBe("42501");
    expect((await table().delete().eq("account_id", developer.id)).status).toBe(
      403,
    );
    for (const change of [
      { details: "" },
      { details: "a\u202eb" },
      { details: "a".repeat(1001) },
    ]) {
      const bad = await table().insert({ ...row, ...change });
      expect(bad.error?.code).toBe("23514");
    }
    const both = await developer.client.from("reports").insert({
      account_id: business.id,
      problem_id: problem,
      reason: "other",
      details: "Two targets.",
    });
    expect(both.error?.code).toBe("23514");
  });
});
