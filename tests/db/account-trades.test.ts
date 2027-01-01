import { beforeAll, describe, expect, it } from "vitest";
import {
  readTradeWith,
  saveTradeWith,
} from "../../src/features/01-accounts/trade";
import type { Account } from "./delivery-setup";
import { member, unfinished, visitor } from "./stack";

let business: Account;
let developer: Account;

beforeAll(async () => {
  [business, developer] = await Promise.all([
    member("business"),
    member("developer"),
  ]);
});

describe("the trade from account setup", () => {
  it("saves a trade that only its owner can read", async () => {
    expect(await saveTradeWith(business.client, "food")).toBe(true);
    expect(await readTradeWith(business.client, business.id)).toBe("food");
    expect(await readTradeWith(developer.client, business.id)).toBeUndefined();
    expect(await readTradeWith(visitor(), business.id)).toBeUndefined();
  });

  it("refuses a trade of the other account type and accounts with no profile", async () => {
    expect(await saveTradeWith(developer.client, "food")).toBe(false);
    expect(await saveTradeWith((await unfinished()).client, "other")).toBe(false);
    expect(await saveTradeWith(visitor(), "other")).toBe(false);
  });
});
