import { expect, it } from "vitest";
import { addImageWith, readImageWith } from "../../src/features/08-page-images/images";
import { jpeg, png } from "../image-bytes";
import { failed } from "./delivery-setup";
import { done, logoPng, photo, vendorWithPage } from "./page-images-setup";
import { administrator, runSql, visitor } from "./stack";

it("rejects undecodable image data before reserving a slot", async () => {
  const owner = await vendorWithPage();
  for (const invalid of [jpeg(), png()]) {
    expect(await owner.add("logo", invalid)).toEqual(failed("wrong-type"));
  }
  expect(await owner.add("logo", logoPng)).toEqual(done);
});

it("limits slot reservation to the server", async () => {
  const owner = await vendorWithPage();
  for (const client of [visitor(), owner.client]) {
    const result = await client.rpc("reserve_page_image", {
      target_page: owner.pageId,
      image_type: "logo",
      mime: "image/jpeg",
      pixels_wide: 1,
      pixels_high: 1,
    });
    expect(result.error?.code).toBe("42501");
  }
  expect(await owner.add("logo")).toEqual(done);
});

it.each([1, 2])("recovers after upload and %i cleanup failures", async (failures) => {
  const owner = await vendorWithPage();
  let deletes = 0;
  let reservations = 0;
  const service = administrator((input, init) => {
    const url = input instanceof Request ? input.url : input.toString();
    if (url.includes("/rpc/reserve_page_image")) {
      reservations++;
    }
    if (url.includes("/storage/v1/") ||
        (init?.method === "DELETE" && ++deletes <= failures)) {
      return Promise.resolve(Response.json({ message: "unavailable" }, { status: 400 }));
    }
    return fetch(input, init);
  });
  expect(await addImageWith(owner.client, service, "logo", photo)).toEqual(
    failed("unavailable"),
  );
  expect(reservations).toBe(1);
  expect(deletes).toBe(2);
  const where = `page_id = '${owner.pageId}'`;
  const id = runSql(`select id from public.page_images where ${where};`);
  if (failures === 2) {
    expect(id).not.toBe("");
    expect(await owner.images()).toEqual([]);
    expect(await readImageWith(visitor(), administrator(), id, "*")).toEqual(
      failed("not-found"),
    );
    expect(await owner.add("logo")).toEqual(failed("full"));
    runSql(`update public.page_images set created_at = now() - interval '6 minutes' where ${where};`);
  } else {
    expect(id).toBe("");
  }
  expect(await owner.add("logo")).toEqual(done);
  runSql(`update public.page_images set created_at = now() - interval '6 minutes' where ${where};`);
  expect(await owner.add("logo")).toEqual(failed("full"));
  expect(await owner.images()).toHaveLength(1);
});
