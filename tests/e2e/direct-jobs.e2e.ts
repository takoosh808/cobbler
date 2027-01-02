import { expect, type Page } from "@playwright/test";
import {
  fillTicket,
  expectFocus,
  fitsViewport,
  heading,
  newPerson,
  register,
  test,
} from "./user";

async function send(vendor: Page, developerPage: string, title: string) {
  await vendor.goto(developerPage);
  await vendor.getByRole("link", { name: "Send a job" }).click();
  await vendor.getByLabel("Title").fill(title);
  await fillTicket(vendor, "Orders get lost.");
  await vendor.getByLabel("Done when").fill("Orders arrive.");
  await vendor.getByLabel("Reward in US dollars").fill("90");
  await vendor.getByLabel("Category").selectOption("data");
  await expect(
    vendor.getByText("You cannot change this after you send the job."),
  ).toHaveCount(3);
  await fitsViewport(vendor);
  await vendor.getByRole("button", { name: "Send job" }).click();
  await expect(heading(vendor, title)).toBeVisible();
  await expect(vendor.getByText("has not answered")).toBeVisible();
  await expect(
    vendor.getByRole("group", { name: /^Sent to / }),
  ).toBeFocused();
}

async function openSent(developer: Page, title: string) {
  await developer.getByRole("link", { name: "Jobs", exact: true }).click();
  await developer
    .getByRole("link", { name: "Jobs sent to you wait for your answer" })
    .click();
  await developer.getByRole("link", { name: title }).click();
  await expect(heading(developer, title)).toBeVisible();
}

test("a vendor sends a job to one developer", { tag: "@desktop" }, async ({
  page: vendor,
  browser,
  healthy,
}) => {
  const owner = newPerson("business");
  const worker = newPerson("developer");
  const context = await browser.newContext();
  const developer = await context.newPage();
  healthy(developer);
  await register(developer, worker);
  await developer.goto("/profile/public-page");
  await developer.getByLabel("Trade").selectOption("data");
  await developer.getByLabel("About").fill("I fix order data.");
  await developer.getByLabel("Start price in US dollars").fill("40");
  await developer.getByRole("button", { name: "Save page" }).click();
  await developer.getByRole("button", { name: "Turn on public page" }).click();
  await developer.getByRole("link", { name: "See your public page" }).click();
  await expect(developer).toHaveURL(/\/neighbors\//);
  const developerPage = developer.url();
  await register(vendor, owner);

  const refused = `Refused ${crypto.randomUUID().slice(0, 8)}`;
  await send(vendor, developerPage, refused);
  await openSent(developer, refused);
  await developer.getByText("Refuse job").click();
  await developer.getByRole("button", { name: "Confirm refusal" }).click();
  await expectFocus(
    developer,
    `${owner.name} sent this job to you`,
    "You refused this job.",
  );

  const title = `Orders ${crypto.randomUUID().slice(0, 8)}`;
  await send(vendor, developerPage, title);
  await openSent(developer, title);
  await fitsViewport(developer);
  await developer.getByText("Accept job").click();
  await developer.getByRole("button", { name: "Confirm acceptance" }).click();
  await expect(developer).toHaveURL(/\/jobs\//);
  await expect(developer.getByLabel("Link to your work")).toBeVisible();
  await expectFocus(developer, "Submit your work", "Link to your work");
  await expect(developer.getByText("Send the job")).toBeVisible();
  await vendor.goto(developer.url());
  await expect(vendor.getByText("must submit the work")).toBeVisible();

  const withdrawn = `Withdrawn ${crypto.randomUUID().slice(0, 8)}`;
  await send(vendor, developerPage, withdrawn);
  await vendor.getByText("Withdraw job").click();
  await vendor.getByRole("button", { name: "Withdraw permanently" }).click();
  await expectFocus(vendor, `Sent to ${worker.name}`, "This job is closed.");
  await context.close();
});
