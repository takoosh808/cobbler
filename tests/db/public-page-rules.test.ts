import { beforeAll, describe, expect, it } from "vitest";
import {
  getOwnPageWith,
  savePageWith,
} from "../../src/features/07-public-pages/owning";
import type { Account } from "./delivery-setup";
import { member, unfinished, visitor } from "./stack";

let business: Account;
let developer: Account;
let pageId: string;

beforeAll(async () => {
  [business, developer] = await Promise.all([
    member("business"),
    member("developer"),
  ]);
  await savePageWith(business.client, {
    trade: "food",
    story: "We bake bread.",
    goods: "Bread.",
    address: "12 Elm Street",
    openingHours: "Daily.",
  });
  await savePageWith(developer.client, {
    trade: "websites",
    about: "I fix sites.",
    startPriceUsd: "40",
  });
  const own = await getOwnPageWith(business.client);
  pageId = own.ok && own.value ? own.value.id.value : "";
});

describe("writing a page", () => {
  it("lets only the owner write, and only the granted columns", async () => {
    for (const client of [visitor(), (await unfinished()).client]) {
      const made = await client
        .from("public_pages")
        .insert({ trade: "food", story: "a" });
      expect(made.error?.code).toBe("42501");
    }
    const other = await developer.client
      .from("public_pages")
      .update({ is_public: true })
      .eq("id", pageId)
      .select("id");
    expect(other.data).toEqual([]);
    for (const forged of [
      { account_id: business.id },
      { kind: "business" as const },
      { id: crypto.randomUUID() },
    ]) {
      const change = await developer.client
        .from("public_pages")
        .update(forged)
        .eq("account_id", developer.id);
      expect(change.error?.code).toBe("42501");
    }
    const removed = await business.client
      .from("public_pages")
      .delete()
      .eq("id", pageId);
    expect(removed.error?.code).toBe("42501");
  });

  it("applies the field rules in the database", async () => {
    const table = () => developer.client.from("public_pages");
    for (const change of [
      { trade: "food" as const },
      { story: "A story." },
      { about: null },
      { about: "a\u202eb" },
      { about: "a".repeat(2001) },
      { start_price_usd: 0 },
      { start_price_usd: 100_001 },
    ]) {
      const bad = await table().update(change).eq("account_id", developer.id);
      expect(bad.error?.code).toBe("23514");
    }
    for (const change of [
      { story: "a".repeat(2001) },
      { goods: "a".repeat(1001) },
      { address: "a".repeat(201) },
      { opening_hours: "" },
      { about: "I fix." },
    ]) {
      const bad = await business.client
        .from("public_pages")
        .update(change)
        .eq("account_id", business.id);
      expect(bad.error?.code).toBe("23514");
    }
  });
});
