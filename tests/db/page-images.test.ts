import { beforeAll, describe, expect, it } from "vitest";
import { setPageVisibilityWith } from "../../src/features/07-public-pages/owning";
import {
  addImageWith,
  readImageWith,
  removeImageWith,
} from "../../src/features/08-page-images/images";
import { jpeg, place } from "../image-bytes";
import { done, photo, vendorWithPage } from "./page-images-setup";
import { failed, type Account } from "./delivery-setup";
import { administrator, member, visitor } from "./stack";

let owner: Awaited<ReturnType<typeof vendorWithPage>>;
let other: Account;
let logo: string;

const bucket = () => administrator().storage.from("page-images");
const clients = () => [visitor(), other.client, owner.client];
const read = (client: Account["client"], image: string) =>
  readImageWith(client, administrator(), image);

beforeAll(async () => {
  [owner, other] = await Promise.all([vendorWithPage(), member("developer")]);
  expect(await owner.add("logo")).toEqual(done);
  logo = (await owner.images())[0]?.id ?? "";
});

describe("page images", () => {
  it("keeps files and rows closed to direct requests, also of the owner", async () => {
    for (const client of clients()) {
      const files = client.storage.from("page-images");
      const name = `${logo}.jpg`;
      const put = await files.upload(`${crypto.randomUUID()}.jpg`, jpeg(), {
        contentType: "image/jpeg",
      });
      expect(put.error).not.toBeNull();
      const replaced = await files.update(name, jpeg(), {
        contentType: "image/jpeg",
      });
      expect(replaced.error).not.toBeNull();
      expect((await files.download(name)).error).not.toBeNull();
      expect((await files.list()).data ?? []).toEqual([]);
      expect((await files.remove([name])).data ?? []).toEqual([]);
      const row = await client.from("page_images").insert({
        page_id: owner.pageId,
        kind: "photo",
        slot: 1,
        content_type: "image/jpeg",
        width: 1,
        height: 1,
      });
      expect(row.error?.code).toBe("42501");
      const change = await client
        .from("page_images")
        .update({ page_id: owner.pageId })
        .eq("id", logo);
      expect(change.error?.code).toBe("42501");
    }
    expect((await bucket().download(`${logo}.jpg`)).error).toBeNull();
  });

  it("lets only the owner add and remove through the site", async () => {
    const guest = await addImageWith(visitor(), administrator(), "photo", jpeg());
    expect(guest).toEqual(failed("unauthenticated"));
    const pageless = await addImageWith(other.client, administrator(), "photo", photo);
    expect(pageless).toEqual(failed("no-page"));
    expect(await removeImageWith(visitor(), logo)).toEqual(
      failed("unauthenticated"),
    );
    expect(await removeImageWith(other.client, logo)).toEqual(
      failed("not-found"),
    );
    const anonymous = await visitor().from("page_images").delete().eq("id", logo);
    expect(anonymous.error?.code).toBe("42501");
    expect(await owner.images()).toHaveLength(1);
  });

  it("stores files without location data", async () => {
    expect(photo.toString("latin1")).toContain(place);
    const stored = await bucket().download(`${logo}.jpg`);
    const text = await stored.data?.text();
    expect(text?.length).toBeGreaterThan(0);
    expect(text).not.toContain(place);
    expect(text).not.toContain("Exif");
  });

  it("refuses other types, large files and more than the maximum", async () => {
    expect(await owner.add("photo", Buffer.from("GIF89a"))).toEqual(
      failed("wrong-type"),
    );
    expect(await owner.add("photo", new Uint8Array(900_001))).toEqual(
      failed("too-large"),
    );
    expect(await owner.add("photo", jpeg({ width: 2001 }))).toEqual(
      failed("too-large"),
    );
    expect(await owner.add("logo")).toEqual(failed("full"));
    const six = await Promise.all(Array.from({ length: 7 }, () => owner.add("photo")));
    expect(six.filter((result) => result.ok)).toHaveLength(6);
    expect(six.filter((result) => !result.ok)).toEqual([failed("full")]);
    for (const slot of [0, 7]) {
      const extra = await administrator().from("page_images").insert({
        page_id: owner.pageId,
        kind: "photo",
        slot,
        content_type: "image/jpeg",
        width: 1,
        height: 1,
      });
      expect(extra.error?.code).toBe("23514");
    }
    for (const [body, contentType] of [
      [new Uint8Array(900_001), "image/jpeg"],
      [Buffer.from("<svg/>"), "image/svg+xml"],
    ] as const) {
      const put = await bucket().upload(`${crypto.randomUUID()}.jpg`, body, {
        contentType,
      });
      expect(put.error).not.toBeNull();
    }
  });

  it("shows the images of a page that is off to its owner only", async () => {
    expect((await read(visitor(), logo)).ok).toBe(true);
    await setPageVisibilityWith(owner.client, false);
    for (const client of [visitor(), other.client]) {
      expect(await read(client, logo)).toEqual(failed("not-found"));
      const listed = await client.rpc("list_page_images", { page: owner.pageId });
      expect(listed.data).toEqual([]);
      const rows = await client.from("page_images").select("id").eq("page_id", owner.pageId);
      expect(rows.data ?? []).toEqual([]);
    }
    expect((await read(owner.client, logo)).ok).toBe(true);
    expect(await removeImageWith(owner.client, logo)).toEqual(done);
    expect(await read(owner.client, logo)).toEqual(failed("not-found"));
  });
});
