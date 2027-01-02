import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import {
  fillTicket,
  expectFocus,
  fitsViewport,
  heading,
  newPerson,
  register,
  test,
  type Person,
} from "./user";

const config = readFileSync(
  new URL("../../supabase/config.toml", import.meta.url),
  "utf8",
);
const projectId = /^project_id = "([^"]+)"/m.exec(config)?.[1] ?? "";

function recordCancellation(businessName: string, title: string) {
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      `supabase_db_${projectId}`,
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

async function pick(page: Page, name: string) {
  await page.getByText(`Pick ${name}`).click();
  await fitsViewport(page);
  await page.getByRole("button", { name: "Confirm pick" }).click();
  await expect(page).toHaveURL(/\/jobs\//);
}

test("a vendor cancels a job and picks again", { tag: "@desktop" }, async ({
  page: business,
  browser,
  healthy,
}) => {
  const title = `Fix booking ${crypto.randomUUID().slice(0, 8)}`;
  const owner = newPerson("business");
  const worker = newPerson("developer");
  const developerContext = await browser.newContext();
  const developer = await member(await developerContext.newPage(), worker);
  healthy(developer);
  await member(business, owner);

  await business.goto("/problems/new");
  await business.getByLabel("Title").fill(title);
  await fillTicket(business, "Bookings fail.");
  await business.getByLabel("Done when").fill("Bookings work.");
  await business.getByLabel("Reward in US dollars").fill("150");
  await business.getByLabel("Category").selectOption("website");
  await business.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(business, title)).toBeVisible();
  const problem = business.url();
  const recorded = `Old ${title}`;
  recordCancellation(owner.name, recorded);

  await developer.goto(problem);
  await developer.getByRole("link", { name: "View the vendor profile" }).click();
  await expect(developer.getByRole("heading", { name: recorded })).toBeVisible();
  await developer.goto(problem);
  await developer.getByLabel("Message to the vendor").fill("I can do it.");
  await developer.getByRole("button", { name: "Send application" }).click();
  await expect(developer.getByText(/^You applied /)).toBeVisible();

  await business.reload();
  await pick(business, worker.name);
  await business.getByText("Cancel job").click();
  await business.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(business.getByText("reopened the problem")).toBeVisible();
  await expectFocus(business, "Cancelled", "reopened the problem");
  await developer.goto(problem);
  await expect(developer.getByText("cancelled your job")).toBeVisible();
  await expect(developer.getByText("after a change request: 1.")).toBeVisible();
  await business.goto(problem);
  await pick(business, worker.name);

  await developer.getByRole("link", { name: "Jobs", exact: true }).click();
  await expect(heading(developer, "Jobs")).toBeVisible();
  await expect(
    developer
      .getByRole("listitem")
      .filter({ hasText: "Work not submitted" })
      .getByRole("link", { name: title }),
  ).toBeVisible();
  await fitsViewport(developer);
  await developerContext.close();
});
