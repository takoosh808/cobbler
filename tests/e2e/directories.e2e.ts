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

async function publish(
  page: Page,
  trade: string,
  fields: Readonly<Record<string, string>>,
) {
  await page.goto("/profile/public-page");
  await page.getByLabel("Trade").selectOption(trade);
  for (const [label, value] of Object.entries(fields)) {
    await page.getByLabel(label).fill(value);
  }
  await page.getByRole("button", { name: "Save page" }).click();
  await page.getByRole("button", { name: "Turn on public page" }).click();
  await expect(page.getByRole("link", { name: "See your public page" })).toBeVisible();
}

async function drawing(page: Page) {
  const url = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 400;
    canvas.getContext("2d")?.fillRect(0, 0, 200, 200);
    return canvas.toDataURL("image/jpeg");
  });
  return {
    name: "work.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(url.slice(url.indexOf(",") + 1), "base64"),
  };
}

test("a vendor and a developer find each other as profile cards", { tag: "@desktop" }, async ({
  page,
}) => {
  const developer = newPerson("developer");
  await register(page, developer);
  await publish(page, "data", {
    About: "I tidy data.",
    "Start price in US dollars": "40",
  });
  await page.getByLabel("Photo file").setInputFiles(await drawing(page));
  await page.getByLabel("Description of the photo").fill("A square");
  await page.getByRole("button", { name: "Add photo" }).click();
  await expect(page.getByText("We added your photo.")).toBeVisible();
  await page.getByLabel("Description of photo 1").fill("A black square");
  await page.getByRole("button", { name: "Save description" }).click();
  await expect(page.getByText("We saved the description.")).toBeVisible();
  await signOut(page);
  await page.goto("/developers");
  await expect(page).toHaveURL("/sign-in");

  const vendor = newPerson("business");
  await register(page, vendor);
  await publish(page, "repair", {
    Story: "We mend bikes.",
    Goods: "Repairs.",
    Address: "3 Oak Street",
    "Opening hours": "Daily.",
  });
  await page.getByRole("navigation").getByRole("link", { name: "Developers" }).click();
  await expect(heading(page, "Developers")).toBeVisible();
  await page.getByLabel("Trade").selectOption("data");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL("/developers?trade=data");
  const card = page.getByRole("listitem").filter({ hasText: developer.name });
  await expect(card.getByText("I tidy data.")).toBeVisible();
  const image = card.getByRole("img", { name: "A black square" });
  await expect
    .poll(() =>
      image.evaluate((node) =>
        node instanceof HTMLImageElement ? node.naturalWidth : 0,
      ),
    )
    .toBe(360);
  await fitsViewport(page);
  await card.getByRole("link", { name: developer.name }).click();
  await expect(heading(page, developer.name)).toBeVisible();
  await expect(page.getByRole("img", { name: "A black square" })).toBeVisible();
  await page.goto("/vendors");
  await expect(page).toHaveURL("/developers");

  await signOut(page);
  await signIn(page, developer.email);
  await expect(heading(page, developer.name)).toBeVisible();
  await page.goto("/vendors?trade=repair");
  const shop = page.getByRole("listitem").filter({ hasText: vendor.name });
  await expect(shop.getByText("We mend bikes.")).toBeVisible();
  await expect(shop.getByText("No image")).toBeVisible();
  await fitsViewport(page);

  const browser = await page.context().newCDPSession(page);
  await browser.send("Page.enable");
  await browser.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
  await page.setViewportSize({ width: 320, height: 700 });
  const words = await shop.getByText("We mend bikes.").boundingBox();
  expect(words?.width).toBeGreaterThanOrEqual(200);
  await fitsViewport(page);
});
