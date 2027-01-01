import { beforeAll, describe, expect, it } from "vitest";
import { setPageVisibilityWith } from "../../src/features/07-public-pages/owning";
import { reportWith } from "../../src/features/06-moderation/reports";
import { removeImageWith } from "../../src/features/08-page-images/images";
import { failed } from "./delivery-setup";
import {
  connectStorageToDatabase,
  done,
  filesDeleted,
  storedFiles,
  vendorWithPage,
} from "./page-images-setup";
import { administrator, member, runSql } from "./stack";

const report = { reason: "offensive", details: "Not right." };

async function filled() {
  const owner = await vendorWithPage();
  await owner.add("logo");
  await owner.add("photo");
  const ids = (await owner.images()).map((image) => image.id);
  expect(storedFiles(ids)).toBe("2");
  return { owner, ids };
}

beforeAll(connectStorageToDatabase);

describe("removing page images", () => {
  it("dispatches pending files past a batch of completed removals", async () => {
    const { ids } = await filled();
    const [image = ""] = ids;
    expect(image).not.toBe("");
    expect(runSql(`
      begin;
      insert into public.image_removals (path, queued_at)
      select gen_random_uuid()::text || '.jpg', now() - interval '4 minutes'
      from generate_series(1, 100);
      delete from public.page_images where id = '${image}';
      select public.purge_removed_images();
      select count(*) from net.http_request_queue where url like '%/${image}.jpg';
      rollback;
    `)).toBe("1");
  });

  it("lets a member report an image and the site owner remove it", async () => {
    const [{ owner, ids }, reporter] = await Promise.all([
      filled(),
      member("developer"),
    ]);
    const [image = ""] = ids;
    const send = (client: typeof owner.client) =>
      reportWith(client, "image", image, report);

    expect(await send(owner.client)).toEqual(failed("forbidden"));
    await setPageVisibilityWith(owner.client, false);
    expect(await send(reporter.client)).toEqual(failed("forbidden"));
    await setPageVisibilityWith(owner.client, true);
    expect(await send(reporter.client)).toEqual(done);
    expect(await send(reporter.client)).toEqual(failed("already-reported"));
    const saved = () =>
      runSql(
        `select concat_ws('|', target_kind, target_name, target_text, num_nonnulls(image_id)) from public.reports where reporter_id = '${reporter.id}';`,
      );
    expect(saved()).toBe(`image|business|${image}.jpg|1`);

    runSql(
      `delete from public.page_images where id = (select image_id from public.reports where reporter_id = '${reporter.id}');`,
    );
    expect(saved()).toBe(`image|business|${image}.jpg|0`);
    await filesDeleted([image]);
    expect(storedFiles(ids)).toBe("1");
  });

  it("deletes the files of a removed image, page and account", async () => {
    const [removed, page, account] = await Promise.all([
      filled(),
      filled(),
      filled(),
    ]);
    for (const id of removed.ids) {
      expect(await removeImageWith(removed.owner.client, id)).toEqual(done);
    }
    runSql(`delete from public.public_pages where id = '${page.owner.pageId}';`);
    const gone = await administrator().auth.admin.deleteUser(account.owner.id);
    expect(gone.error).toBeNull();
    const ids = [...removed.ids, ...page.ids, ...account.ids];
    await filesDeleted(ids);
    runSql(
      "update public.image_removals set queued_at = now() - interval '1 hour'; select public.purge_removed_images();",
    );
    const queued = await administrator()
      .from("image_removals")
      .select("path")
      .in("path", ids.map((id) => `${id}.jpg`));
    expect(queued.data).toEqual([]);
  });

  it("stops a loop of add and remove", async () => {
    const owner = await vendorWithPage();
    const codes: (string | undefined)[] = [];
    for (let turn = 0; turn < 41; turn += 1) {
      const result = await owner.add("logo");
      codes.push(result.ok ? undefined : result.error.code);
      const [logo] = await owner.images();
      if (logo) {
        await owner.client.from("page_images").delete().eq("id", logo.id);
      }
    }
    expect(codes.filter((code) => code === undefined)).toHaveLength(40);
    expect(codes.at(-1)).toBe("rate-limited");
  });
});
