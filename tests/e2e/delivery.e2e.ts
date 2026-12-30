import { expect, type Page } from "@playwright/test";
import {
  fitsViewport,
  heading,
  newPerson,
  register,
  test,
  type Person,
} from "./user";

async function member(page: Page, person: Person) {
  await register(page, person);
  return page;
}

async function submit(page: Page, link: string, button: string) {
  await page.getByLabel("Link to your work").fill(link);
  await page.getByLabel("Notes").fill(`See ${link}`);
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByText("Waiting for review")).toBeVisible();
}

async function pick(page: Page, name: string) {
  await page.getByText(`Pick ${name}`).click();
  await fitsViewport(page);
  await page.getByRole("button", { name: "Confirm pick" }).click();
  await expect(page).toHaveURL(/\/jobs\//);
}

async function confirmPayment(page: Page, label: string) {
  await page.getByText(label).click();
  await page.getByRole("button", { name: "Yes, confirm" }).click();
}

test("a job goes from pick to a developer's profile", async ({
  page: business,
  browser,
}) => {
  const title = `Fix booking ${crypto.randomUUID().slice(0, 8)}`;
  const first = "https://example.com/first";
  const second = "https://example.com/second";
  const owner = newPerson("business");
  const worker = newPerson("developer");
  const developerContext = await browser.newContext();
  const developer = await member(await developerContext.newPage(), worker);
  await member(business, owner);

  await business.goto("/problems/new");
  await business.getByLabel("Title").fill(title);
  await business.getByLabel("Description").fill("Bookings fail.");
  await business.getByLabel("Done when").fill("Bookings work.");
  await business.getByLabel("Reward in US dollars").fill("150");
  await business.getByLabel("Category").selectOption("website");
  await business.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(business, title)).toBeVisible();
  const problem = business.url();

  await developer.goto(problem);
  await developer.getByLabel("Message to the business").fill("I can do it.");
  await business.getByRole("link", { name: "Edit problem" }).click();
  await business.getByLabel("Reward in US dollars").fill("120");
  await business.getByRole("button", { name: "Save changes" }).click();
  await expect(heading(business, title)).toBeVisible();
  await developer.getByRole("button", { name: "Send application" }).click();
  await expect(developer.getByText("changed while you were")).toBeVisible();
  await expect(developer.getByText("$120")).toBeVisible();
  await developer.getByRole("button", { name: "Send application" }).click();
  await expect(developer.getByText(/^You applied /)).toBeVisible();

  await business.getByRole("link", { name: "Edit problem" }).click();
  for (const label of ["Reward in US dollars", "Done when"]) {
    await expect(business.getByLabel(label)).toHaveAttribute("readonly", "");
  }
  await business.goto(problem);
  await pick(business, worker.name);
  await business.getByText("Cancel job").click();
  await business.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(business.getByText("the problem was reopened")).toBeVisible();
  await business.goto(problem);
  await pick(business, worker.name);
  await expect(business.getByText("Waiting for work")).toBeVisible();
  const job = business.url();

  await developer.goto("/applications");
  await expect(developer.getByText("You were picked")).toBeVisible();

  await developer.getByRole("link", { name: "Jobs", exact: true }).click();
  await expect(heading(developer, "Jobs")).toBeVisible();
  const cards = developer.getByRole("listitem");
  await expect(cards.filter({ hasText: "Cancelled" })).toBeVisible();
  await cards
    .filter({ hasText: "Waiting for work" })
    .getByRole("link", { name: title })
    .click();
  await submit(developer, first, "Submit work");
  await expect(developer.getByText(/has until .+ UTC to review/)).toBeVisible();
  await fitsViewport(developer);

  await business.reload();
  await expect(business.getByText(/has until .+ UTC to review/)).toBeVisible();
  await expect(business.getByRole("link", { name: first })).toHaveAttribute(
    "rel",
    "nofollow noopener noreferrer",
  );
  const stale = await business.context().newPage();
  await stale.goto(job);
  await business.getByLabel("What needs to change").fill("Fix mobile too.");
  await business.getByRole("button", { name: "Request changes" }).click();
  await expect(
    business.getByText(`Waiting for ${worker.name} to resubmit.`),
  ).toBeVisible();
  await fitsViewport(business);
  await stale.getByText("Accept work").click();
  await stale.getByRole("button", { name: "Confirm acceptance" }).click();
  await expect(stale.getByText("This job has changed")).toBeVisible();
  await stale.close();

  await developer.reload();
  await expect(developer.getByText("Fix mobile too.")).toBeVisible();
  await submit(developer, second, "Resubmit work");

  await business.reload();
  await business.getByText("Accept work").click();
  await business.getByRole("button", { name: "Confirm acceptance" }).click();
  await expect(business.getByText("Waiting for payment")).toBeVisible();
  await confirmPayment(business, "I sent the payment");
  await expect(business.getByText("You confirmed.")).toBeVisible();
  await fitsViewport(business);

  await developer.goto("/profile");
  await expect(developer.getByText("No completed jobs yet")).toBeVisible();
  await developer.goto(job);
  await confirmPayment(developer, "I received the payment");
  await expect(developer.getByText("Both sides confirmed")).toBeVisible();

  await developer.goto("/profile");
  await expect(developer.getByRole("link", { name: title })).toBeVisible();
  await fitsViewport(developer);
  await developerContext.close();
});
