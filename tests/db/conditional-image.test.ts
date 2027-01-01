import { expect, it, vi } from "vitest";
import { setPageVisibilityWith } from "../../src/features/07-public-pages/owning";
import {
  readImageWith,
  removeImageWith,
} from "../../src/features/08-page-images/images";
import { failed } from "./delivery-setup";
import { done, vendorWithPage } from "./page-images-setup";
import { administrator, visitor } from "./stack";

it("checks visibility on every cache hit and only downloads stale images", async () => {
  const owner = await vendorWithPage();
  expect(await owner.add("logo")).toEqual(done);
  const id = (await owner.images())[0]?.id ?? "";
  expect(id).not.toBe("");
  const tag = `"${id}"`;
  const guest = visitor();
  const service = administrator();
  const storage = vi.spyOn(service.storage, "from");

  for (const header of [tag, `"old", W/${tag}`, "*"]) {
    expect(await readImageWith(guest, service, id, header)).toEqual(done);
  }
  expect(storage).not.toHaveBeenCalled();

  const stale = await readImageWith(guest, service, id, '"old"');
  expect(stale.ok && stale.value?.bytes.size).toBeGreaterThan(0);
  expect(storage).toHaveBeenCalledTimes(1);

  expect(await setPageVisibilityWith(owner.client, false)).toEqual(done);
  expect(await readImageWith(guest, service, id, tag)).toEqual(failed("not-found"));
  expect(await readImageWith(owner.client, service, id, tag)).toEqual(done);
  expect(await removeImageWith(owner.client, id)).toEqual(done);
  expect(await readImageWith(owner.client, service, id, "*")).toEqual(
    failed("not-found"),
  );
  expect(storage).toHaveBeenCalledTimes(1);
});
