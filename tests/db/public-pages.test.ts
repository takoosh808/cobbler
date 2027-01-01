import { beforeAll, describe, expect, it } from "vitest";
import {
  getOwnPageWith,
  savePageWith,
  setPageVisibilityWith,
} from "../../src/features/07-public-pages/owning";
import {
  listPublicJobsWith,
  readPublicJobWith,
  readPublicPageWith,
} from "../../src/features/07-public-pages/reading";
import { failed, post, type Account } from "./delivery-setup";
import { member, runSql, visitor } from "./stack";

const shop = {
  trade: "food",
  story: "We bake bread.",
  goods: "Bread and rolls.",
  address: "12 Elm Street",
  openingHours: "Monday to Friday, 8 to 4.",
};
const work = { trade: "websites", about: "I fix sites.", startPriceUsd: "40" };
const done = { ok: true, value: null };

let business: Account;
let developer: Account;
let problem: string;
let pageId: string;

const ownId = async (account: Account) => {
  const own = await getOwnPageWith(account.client);
  return own.ok && own.value ? own.value.id.value : "";
};

beforeAll(async () => {
  [business, developer] = await Promise.all([
    member("business"),
    member("developer"),
  ]);
  problem = await post(business);
  expect(await savePageWith(business.client, shop)).toEqual(done);
  expect(await savePageWith(developer.client, work)).toEqual(done);
  pageId = await ownId(business);
});

describe("a page that is off", () => {
  it("is hidden from visitors and other members", async () => {
    for (const client of [visitor(), developer.client]) {
      expect(await readPublicPageWith(client, pageId)).toEqual(
        failed("not-found"),
      );
      expect(await readPublicJobWith(client, problem)).toEqual(
        failed("not-found"),
      );
      expect(await listPublicJobsWith(client, pageId, undefined)).toEqual({
        ok: true,
        value: { items: [], next: null },
      });
    }
    const seen = await developer.client
      .from("public_pages")
      .select("id")
      .eq("id", pageId);
    expect(seen.data).toEqual([]);
  });

  it("opens when its owner turns it on and closes again", async () => {
    expect(await setPageVisibilityWith(business.client, true)).toEqual(done);
    const read = await visitor().rpc("read_public_page", { page: pageId });
    expect(read.data).toEqual([
      {
        id: pageId,
        display_name: "business",
        kind: "business",
        trade: "food",
        story: shop.story,
        goods: shop.goods,
        address: shop.address,
        opening_hours: shop.openingHours,
        about: null,
        start_price_usd: null,
      },
    ]);
    const jobs = await visitor().rpc("list_public_jobs", { page: pageId });
    expect(Object.keys(jobs.data?.[0] ?? {}).sort()).toEqual(
      [
        "category",
        "id",
        "priority",
        "reward_usd",
        "summary",
        "ticket_number",
        "title",
        "type",
      ],
    );
    const job = await visitor().rpc("read_public_job", { job: problem });
    expect(Object.keys(job.data?.[0] ?? {}).sort()).toEqual([
      "category",
      "description",
      "display_name",
      "done_when",
      "expected_result",
      "id",
      "link_url",
      "page_id",
      "priority",
      "reward_usd",
      "steps_to_reproduce",
      "technology",
      "ticket_number",
      "title",
      "type",
    ]);
    expect(await setPageVisibilityWith(business.client, false)).toEqual(done);
    expect(await readPublicPageWith(visitor(), pageId)).toEqual(
      failed("not-found"),
    );
    expect(await readPublicJobWith(visitor(), problem)).toEqual(
      failed("not-found"),
    );
  });
});

describe("access", () => {
  it("gives visitors five functions and no table or column", () => {
    expect(
      runSql(`
        select c.relname from pg_class c
        where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p', 'f')
          and (has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger')
            or has_any_column_privilege('anon', c.oid, 'select, insert, update, references'));
        select relname from pg_class
        where relnamespace = 'public'::regnamespace
          and case when relkind = 'S' then has_sequence_privilege('anon', oid, 'usage, select, update') else false end;
      `),
    ).toBe("");
    expect(
      runSql(`
        select proname from pg_proc
        where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')
        order by proname;
      `),
    ).toBe(
      "list_page_images\nlist_public_jobs\nread_page_image\nread_public_job\nread_public_page",
    );
  });
});

describe("open jobs", () => {
  it("lists only open problems of that vendor, in bounded pages", async () => {
    await setPageVisibilityWith(business.client, true);
    runSql(`
      insert into public.problems (business_id, title, description, done_when, reward_usd, category)
      select '${business.id}', 'Job ' || n, 'Text.', 'Done.', 5, 'other' from generate_series(1, 21) as n;
      update public.problems set closed_at = now() where business_id = '${business.id}' and title = 'Job 21';
    `);
    const first = await listPublicJobsWith(visitor(), pageId, undefined);
    const next = first.ok ? first.value.next : null;
    expect(first.ok && first.value.items.length).toBe(20);
    const rest = await listPublicJobsWith(visitor(), pageId, next);
    expect(rest.ok && rest.value.items.map((job) => job.id.value)).toEqual([
      problem,
    ]);
    const closed = runSql(
      `select id from public.problems where business_id = '${business.id}' and closed_at is not null;`,
    );
    expect(await readPublicJobWith(visitor(), closed)).toEqual(
      failed("not-found"),
    );
  });

  it("keeps the page text with a report about its owner", async () => {
    await developer.client
      .from("reports")
      .insert({ account_id: business.id, reason: "spam", details: "Spam." });
    expect(
      runSql(
        `select target_text from public.reports where account_id = '${business.id}';`,
      ),
    ).toContain(shop.story);
  });

  it("copies nothing from a page that is off", async () => {
    await business.client
      .from("reports")
      .insert({ account_id: developer.id, reason: "spam", details: "Spam." });
    expect(
      runSql(
        `select target_text from public.reports where account_id = '${developer.id}';`,
      ),
    ).not.toContain(work.about);
  });
});
