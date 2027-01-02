import { expect, type Page } from "@playwright/test";
import {
  fitsViewport,
  heading,
  newPerson,
  register,
  signIn,
  signOut,
  test,
} from "./user";

const place = "GPS 47.6062 N 122.3321 W";

async function photo(page: Page) {
  const url = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2400;
    canvas.height = 1200;
    canvas.getContext("2d")?.fillRect(0, 0, 600, 600);
    return canvas.toDataURL("image/jpeg");
  });
  const picture = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  const note = Buffer.from(`Exif\0\0${place}`);
  return {
    name: "shop.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.concat([
      picture.subarray(0, 2),
      Buffer.from([0xff, 0xe1, 0, note.length + 2]),
      note,
      picture.subarray(2),
    ]),
  };
}

async function loaded(page: Page, alt: string): Promise<string> {
  const image = page.getByRole("img", { name: alt });
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      image.evaluate((node) =>
        node instanceof HTMLImageElement ? node.naturalWidth : 0,
      ),
    )
    .toBeGreaterThan(0);
  return (await image.getAttribute("src")) ?? "";
}

test("an owner adds and removes images that follow the page, and a member reports one", { tag: "@desktop" }, async ({
  page,
  browser,
  healthy,
}) => {
  const visitor = await (await browser.newContext()).newPage();
  healthy(visitor);
  const vendor = newPerson("business");
  await register(page, vendor);
  await page.goto("/profile/public-page");
  await expect(page.getByText("Save your page before you add images.")).toBeVisible();
  await page.getByLabel("Trade").selectOption("food");
  for (const label of ["Story", "Goods", "Address", "Opening hours"]) {
    await page.getByLabel(label).fill("Bread.");
  }
  await page.getByRole("button", { name: "Save page" }).click();
  await expect(page.getByLabel("Logo file")).toBeVisible();

  const plain = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const without = await plain.newPage();
  healthy(without);
  await without.goto("/profile/public-page");
  await expect(without.locator("noscript p").first()).toContainText(
    "Turn on JavaScript.",
  );
  await without.getByLabel("Logo file").setInputFiles(await photo(page));
  await without.getByRole("button", { name: "Add logo" }).click();
  await expect(without).toHaveURL(/\/profile\/public-page$/);
  await plain.close();

  await page.getByLabel("Logo file").setInputFiles({
    name: "notes.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await page.getByRole("button", { name: "Add logo" }).click();
  await expect(page.getByText("Select a JPEG, PNG or WebP image.")).toBeVisible();
  await page.getByLabel("Logo file").setInputFiles(await photo(page));
  await page.getByRole("button", { name: "Add logo" }).click();
  await expect(page.getByText("To use a different logo, remove this one first.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Logo" })).toBeFocused();
  await page.getByLabel("Photo file").setInputFiles(await photo(page));
  await page.getByRole("button", { name: "Add photo" }).click();
  await expect(page.getByText("We added your photo.")).toBeVisible();
  const own = await loaded(page, "Your photo 1");
  await loaded(page, "Your logo");
  await fitsViewport(page);

  const stored = await page.request.get(own);
  expect(stored.headers()["content-type"]).toBe("image/jpeg");
  expect(stored.headers()["cache-control"]).toBe("private, no-cache");
  const tag = stored.headers()["etag"] ?? "";
  expect(tag).not.toBe("");
  const cached = () => visitor.request.get(own, { headers: { "If-None-Match": tag } });
  expect((await cached()).status()).toBe(404);
  expect((await stored.body()).toString("latin1")).not.toContain(place);
  expect((await visitor.request.get(own)).status()).toBe(404);

  await page.getByRole("button", { name: "Turn on public page" }).click();
  const link = page.getByRole("link", { name: "See your public page" });
  const pagePath = (await link.getAttribute("href")) ?? "";
  await visitor.goto(pagePath);
  await expect(heading(visitor, vendor.name)).toBeVisible();
  await loaded(visitor, `Logo of ${vendor.name}`);
  const shown = await loaded(visitor, `Photo 1 of ${vendor.name}`);
  expect((await cached()).status()).toBe(304);
  await expect(visitor.getByText("Report photo 1")).toHaveCount(0);
  await fitsViewport(visitor);

  await signOut(page);
  await register(page, newPerson("developer"));
  await page.goto(pagePath);
  await page.getByText("Report photo 1").click();
  await page.getByLabel("Reason").filter({ visible: true }).selectOption("offensive");
  await page.getByLabel("What happened?").filter({ visible: true }).fill("Wrong picture.");
  await page.getByRole("button", { name: "Send report" }).filter({ visible: true }).click();
  await expect(page.getByText("We received your report.")).toBeVisible();

  await signOut(page);
  await signIn(page, vendor.email);
  await expect(heading(page, vendor.name)).toBeFocused();
  await page.goto("/profile/public-page");
  await page.getByText("Remove photo 1").click();
  await page.getByRole("button", { name: "Delete image" }).filter({ visible: true }).click();
  await expect(page.getByText("No photos.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Photos" })).toBeFocused();
  expect((await visitor.request.get(shown)).status()).toBe(404);
  expect((await cached()).status()).toBe(404);
  await visitor.context().close();
});
