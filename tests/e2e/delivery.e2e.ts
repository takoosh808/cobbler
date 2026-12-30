import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";
import {
  fitsViewport,
  heading,
  newPerson,
  register,
  test,
  type Person,
} from "./user";

function recordCancellation(businessName: string, title: string) {
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_cobbler",
      "psql",
      "-U",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    {
      input: `insert into public.cancelled_jobs (business_id, title, cancelled_at) select id, '${title}', now() from public.profiles where display_name = '${businessName}';`,
    },
  );
}

async function member(page: Page, person: Person) {
  await register(page, person);
  return page;
}

async function submit(page: Page, link: string, button: string) {
  await page.getByLabel("Link to your work").fill(link);
  await page.getByLabel("Notes").fill(`See ${link}`);
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByText("Review not done")).toBeVisible();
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
  const recorded = `Old ${title}`;
  recordCancellation(owner.name, recorded);

  await developer.goto(problem);
  await developer.getByRole("link", { name: "View the business profile" }).click();
  await expect(developer.getByRole("heading", { name: recorded })).toBeVisible();
  await developer.goto(problem);
  await developer.getByLabel("Message to the business").fill("I can do it.");
  await developer.getByRole("button", { name: "Send application" }).click();
  await expect(developer.getByText(/^You applied /)).toBeVisible();

  await business.reload();
  await pick(business, worker.name);
  await business.getByText("Cancel job").click();
  await business.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(business.getByText("reopened the problem")).toBeVisible();
  await developer.goto(problem);
  await expect(developer.getByText("cancelled your job")).toBeVisible();
  await expect(developer.getByText("after a change request: 1.")).toBeVisible();
  await business.goto(problem);
  await pick(business, worker.name);
  const job = business.url();

  await developer.getByRole("link", { name: "Jobs", exact: true }).click();
  await expect(heading(developer, "Jobs")).toBeVisible();
  await developer
    .getByRole("listitem")
    .filter({ hasText: "Work not submitted" })
    .getByRole("link", { name: title })
    .click();
  await submit(developer, first, "Submit work");
  await expect(developer.getByText(/must review the work before .+ UTC/)).toBeVisible();
  await fitsViewport(developer);

  await business.reload();
  await expect(business.getByText(/must review the work before .+ UTC/)).toBeVisible();
  await expect(business.getByRole("link", { name: first })).toHaveAttribute(
    "rel",
    "nofollow noopener noreferrer",
  );
  await business.getByLabel("What must change").fill("Fix mobile too.");
  await business.getByRole("button", { name: "Request changes" }).click();
  await expect(
    business.getByText(`Next, ${worker.name} must resubmit the work.`),
  ).toBeVisible();
  await fitsViewport(business);

  await developer.reload();
  await expect(developer.getByText("Fix mobile too.")).toBeVisible();
  await submit(developer, second, "Resubmit work");

  await business.reload();
  await business.getByText("Accept work").click();
  await business.getByRole("button", { name: "Confirm acceptance" }).click();
  await expect(business.getByText("Payment not confirmed")).toBeVisible();
  await confirmPayment(business, "I sent the payment");
  await expect(business.getByText("You confirmed.")).toBeVisible();
  await fitsViewport(business);

  await developer.goto(job);
  await confirmPayment(developer, "I received the payment");
  await expect(developer.getByText("The business and the developer confirmed")).toBeVisible();

  await developer.goto("/profile");
  await expect(developer.getByRole("link", { name: title })).toBeVisible();
  await fitsViewport(developer);
  await developerContext.close();
});
