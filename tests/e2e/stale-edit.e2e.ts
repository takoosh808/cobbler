import { expect } from "@playwright/test";
import { fillTicket, heading, newPerson, register, test } from "./user";

test("a stale edit without script stays refused when it is sent again", async ({
  page,
  context,
  browser,
  healthy,
}) => {
  const title = `Fix checkout ${crypto.randomUUID().slice(0, 8)}`;
  await register(page, newPerson("business"));
  await page.goto("/problems/new");
  await page.getByLabel("Title").fill(title);
  await fillTicket(page, "The total is wrong.");
  await page.getByLabel("Done when").fill("The total is right.");
  await page.getByLabel("Reward in US dollars").fill("150");
  await page.getByLabel("Category").selectOption("website");
  await page.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(page, title)).toBeVisible();
  const edit = `${page.url()}/edit`;

  const scriptless = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await context.storageState(),
  });
  const stale = await scriptless.newPage();
  healthy(stale);
  await stale.goto(edit);
  await stale.getByLabel("Title").fill(`${title} old tab`);

  await page.goto(edit);
  await page.getByLabel("Title").fill(`${title} newer`);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(heading(page, `${title} newer`)).toBeVisible();

  const send = async () => {
    const answered = stale.waitForResponse(
      (response) => response.request().method() === "POST",
    );
    await stale.getByRole("button", { name: "Save changes" }).click();
    await answered;
    await expect(
      stale.getByText("This job changed after you opened this page."),
    ).toBeVisible();
  };
  await send();
  await send();
  await page.reload();
  await expect(heading(page, `${title} newer`)).toBeVisible();
  await scriptless.close();
});
