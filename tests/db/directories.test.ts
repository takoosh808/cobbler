import { beforeAll, describe, expect, it } from "vitest";
import {
  addImageWith,
  describeImageWith,
  listImagesWith,
} from "../../src/features/08-page-images/images";
import {
  savePageWith,
  setPageVisibilityWith,
} from "../../src/features/07-public-pages/owning";
import { listDirectoryWith } from "../../src/features/10-directories/directory";
import { developerTrades, vendorTrades } from "../../src/shared/trades";
import { done, logoPng, photo, vendorWithPage } from "./page-images-setup";
import { failed, type Account } from "./delivery-setup";
import { administrator, member, runSql, unfinished, visitor } from "./stack";

const work = { trade: "design", about: "I draw.\nSecond line.", startPriceUsd: "40" };

let vendor: Awaited<ReturnType<typeof vendorWithPage>>;
let developer: Account;
let developerPage: string;

const developers = async (input: object = { trade: "design" }) => {
  const listed = await listDirectoryWith(vendor.client, developerTrades, input);
  return listed.ok ? listed.value : { items: [], next: null };
};

const own = async (input: object = { trade: "design" }) =>
  (await developers(input)).items.find((item) => item.id.value === developerPage);

const add = (kind: string, bytes: Uint8Array, description?: string) =>
  addImageWith(developer.client, administrator(), kind, bytes, description);

beforeAll(async () => {
  [vendor, developer] = await Promise.all([
    vendorWithPage(),
    member("developer"),
  ]);
  await savePageWith(developer.client, work);
  developerPage = runSql(
    `update public.public_pages set created_at = now() + interval '2 days' where account_id = '${developer.id}' returning id;`,
  ).split("\n")[0] ?? "";
});

describe("the lists", () => {
  it("shows a page only while its owner has it on", async () => {
    expect(await own()).toBeUndefined();
    expect(await own({})).toBeUndefined();
    await setPageVisibilityWith(developer.client, true);
    expect(await own({})).toBeDefined();
    expect(await own({ trade: "data" })).toBeUndefined();
    expect(await own()).toMatchObject({
      name: "developer",
      trade: "design",
      summary: "I draw.",
      professor: false,
      image: null,
    });
  });

  it("gives each account type only the other one", async () => {
    const seen = await developer.client.rpc("list_directory");
    const kinds = runSql(
      `select distinct kind from public.public_pages where id = any ('{${(seen.data ?? []).map((row) => row.id).join(",")}}');`,
    );
    expect(kinds).toBe("business");
    expect(
      await listDirectoryWith(developer.client, vendorTrades, { trade: "design" }),
    ).toEqual(failed("invalid-input"));
  });

  it("refuses visitors and accounts that are not finished", async () => {
    const guest = await visitor().rpc("list_directory");
    expect(guest.error?.code).toBe("42501");
    const newcomer = await unfinished();
    const listed = await newcomer.client.rpc("list_directory");
    expect(listed.data).toEqual([]);
  });
});

describe("card images and marks", () => {
  it("needs a description for a photo of a developer", async () => {
    expect(await add("photo", photo)).toEqual(failed("no-description"));
    expect(await add("photo", photo, "  ")).toEqual(failed("no-description"));
    const direct = await administrator().rpc("reserve_page_image", {
      target_page: developerPage,
      image_type: "photo",
      mime: "image/jpeg",
      pixels_wide: 3,
      pixels_high: 2,
    });
    expect(direct.error?.code).toBe("23514");
    expect(await add("photo", photo, "A red poster")).toEqual(done);
    const listed = await listImagesWith(developer.client, developerPage);
    expect(listed.ok && listed.value[0]?.description).toBe("A red poster");
  });

  it("lets only the owner change a description and never empty it", async () => {
    const listed = await listImagesWith(developer.client, developerPage);
    const id = listed.ok ? listed.value[0]?.id : undefined;
    expect(await describeImageWith(vendor.client, id, "Not mine")).toEqual(
      failed("not-found"),
    );
    expect(await describeImageWith(developer.client, id, " ")).toEqual(
      failed("no-description"),
    );
    const emptied = await developer.client
      .from("page_images")
      .update({ description: null })
      .eq("id", id ?? "");
    expect(emptied.error?.code).toBe("23514");
    expect(await describeImageWith(developer.client, id, "A red poster")).toEqual(
      done,
    );
  });

  it("takes no description for a logo or a vendor image", async () => {
    await vendor.add("logo", logoPng);
    const changed = await vendor.client
      .from("page_images")
      .update({ description: "Hidden text" })
      .eq("page_id", vendor.pageId)
      .select("id");
    expect(changed.data).toEqual([]);
  });

  it("uses the logo before the first photo", async () => {
    expect((await own())?.image).toMatchObject({
      kind: "photo",
      description: "A red poster",
    });
    expect(await add("logo", logoPng)).toEqual(done);
    expect((await own())?.image).toMatchObject({
      kind: "logo",
      description: null,
    });
  });

  it("marks an approved professor and no waiting one", async () => {
    const mark = async () => {
      const listed = await listDirectoryWith(developer.client, vendorTrades, {
        trade: "food",
      });
      return listed.ok
        ? listed.value.items.find((item) => item.id.value === vendor.pageId)?.professor
        : undefined;
    };
    runSql(`
      update public.public_pages set created_at = now() + interval '2 days' where id = '${vendor.pageId}';
      insert into public.professors (account_id, details) values ('${vendor.id}', 'I teach.');
    `);
    expect(await mark()).toBe(false);
    runSql(
      `update public.professors set approved_at = now() where account_id = '${vendor.id}';`,
    );
    expect(await mark()).toBe(true);
  });
});

describe("pages of a fixed size", () => {
  it("gives 20 profiles and then the rest", async () => {
    runSql(`
      with made as (
        insert into auth.users (id, email)
        select gen_random_uuid(), gen_random_uuid() || '@example.test' from generate_series(1, 21)
        returning id
      )
      insert into public.profiles (id, role, display_name)
      select id, 'developer', 'Listed' from made;
      insert into public.public_pages (account_id, trade, about, start_price_usd, is_public, created_at)
      select id, 'integrations', 'I connect.', 5, true, now() + interval '3 days'
      from public.profiles where display_name = 'Listed';
    `);
    const first = await developers({ trade: "integrations" });
    expect(first.items.length).toBe(20);
    expect(first.items.filter((item) => item.trade !== "integrations")).toEqual([]);
    const rest = await developers({ trade: "integrations", after: first.next });
    const ids = [...first.items, ...rest.items].map((item) => item.id.value);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(21);
    runSql(
      "update public.public_pages set is_public = false where account_id in (select id from public.profiles where display_name = 'Listed');",
    );
  });
});
