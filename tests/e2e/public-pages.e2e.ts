import { expect, type Page } from "@playwright/test";
import {
  fitsViewport,
  heading,
  newPerson,
  register,
  signOut,
  test,
} from "./user";

async function setUpPage(page: Page, fields: Readonly<Record<string, string>>, trade: string) {
  await page.goto("/profile");
  await page.getByRole("link", { name: "Set up my public page" }).click();
  await expect(heading(page, "My public page")).toBeVisible();
  await expect(page.getByText("Save your page before you turn it on.")).toBeVisible();
  await page.getByLabel("Trade").selectOption(trade);
  for (const [label, value] of Object.entries(fields)) {
    await page.getByLabel(label).fill(value);
  }
  await page.getByRole("button", { name: "Save page" }).click();
  await expect(page.getByText("We saved your page.")).toBeVisible();
  await fitsViewport(page);
}

async function turnOn(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Turn on public page" }).click();
  const link = page.getByRole("link", { name: "See your public page" });
  await expect(link).toBeVisible();
  return (await link.getAttribute("href")) ?? "";
}

async function servedHead(page: Page, path: string): Promise<string> {
  const response = await page.request.get(path);
  expect(response.status()).toBe(200);
  const html = await response.text();
  return html.slice(0, html.indexOf("</head>"));
}

test("public pages open to visitors only while their owner has them on", { tag: "@desktop" }, async ({
  page,
  browser,
  healthy,
}) => {
  const visitor = await (await browser.newContext()).newPage();
  healthy(visitor);
  const vendor = newPerson("business");
  const title = `Fix till ${crypto.randomUUID().slice(0, 8)}`;
  await register(page, vendor, "food");
  await page.goto("/profile/public-page");
  await expect(page.getByLabel("Trade")).toHaveValue("food");
  await page.goto("/problems/new");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Description").fill("The total is wrong.");
  await page.getByLabel("Done when").fill("The total is right.");
  await page.getByLabel("Reward in US dollars").fill("75");
  await page.getByLabel("Category").selectOption("other");
  await page.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(page, title)).toBeVisible();
  const jobPath = new URL(page.url()).pathname.replace("/problems/", "/open-jobs/");

  await setUpPage(
    page,
    {
      Story: "We bake bread.",
      Goods: "Bread and rolls.",
      Address: "12 Elm Street",
      "Opening hours": "Monday to Friday, 8 to 4.",
    },
    "food",
  );
  expect((await visitor.goto(jobPath))?.status()).toBe(404);
  const pagePath = await turnOn(page);

  await visitor.goto(pagePath);
  await expect(heading(visitor, vendor.name)).toBeVisible();
  await expect(visitor.getByText("12 Elm Street")).toBeVisible();
  await expect(visitor.getByText("Report this person")).toHaveCount(0);
  await fitsViewport(visitor);
  const head = await servedHead(visitor, pagePath);
  expect(head).toContain(`<title>${vendor.name} | vend/r</title>`);
  expect(head).toContain('content="Food and drink. We bake bread."');
  await visitor.getByRole("link", { name: title }).click();
  await expect(heading(visitor, title)).toBeVisible();
  await expect(visitor).toHaveURL(jobPath);
  await expect(visitor).toHaveTitle(`${title} | vend/r`);
  expect(await servedHead(visitor, jobPath)).toContain(`job from ${vendor.name}. The total is wrong.`);
  await fitsViewport(visitor);
  await visitor.goto("/problems");
  await expect(visitor).toHaveURL("/sign-in");

  await signOut(page);
  const developer = newPerson("developer");
  await register(page, developer);
  await setUpPage(page, { About: "I fix websites.", "Start price in US dollars": "40" }, "websites");
  const developerPath = await turnOn(page);
  await visitor.goto(developerPath);
  await expect(heading(visitor, developer.name)).toBeVisible();
  await expect(visitor.getByText("$40")).toBeVisible();

  await page.goto(pagePath);
  await page.getByText("Report this person").click();
  await page.getByLabel("Reason").selectOption("other");
  await page.getByLabel("What happened?").fill("Wrong address.");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("We received your report.")).toBeVisible();

  await page.goto("/profile/public-page");
  await page.getByRole("button", { name: "Turn off public page" }).click();
  await expect(page.getByText("Your public page is off.")).toBeVisible();
  expect((await visitor.goto(developerPath))?.status()).toBe(404);
  await visitor.context().close();
});
