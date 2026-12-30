import { expect, test as base, type Page } from "@playwright/test";
import { z } from "zod";
import {
  heading,
  newPerson,
  register,
  signIn,
  test,
  type Role,
} from "./user";

const deployed = process.env["E2E_BASE_URL"]
  ? z
      .object({
        E2E_BASE_URL: z.url({ protocol: /^https?$/ }),
        E2E_BUSINESS_EMAIL: z.email(),
        E2E_BUSINESS_PASSWORD: z.string().min(1),
        E2E_DEVELOPER_EMAIL: z.email(),
        E2E_DEVELOPER_PASSWORD: z.string().min(1),
      })
      .parse(process.env)
  : null;

const launch = deployed ? base : test;

if (deployed) {
  base.use({ baseURL: deployed.E2E_BASE_URL });
}

async function enter(page: Page, role: Role): Promise<string> {
  if (!deployed) {
    const person = newPerson(role);
    await register(page, person);
    return person.name;
  }
  const account =
    role === "business"
      ? {
          email: deployed.E2E_BUSINESS_EMAIL,
          secret: deployed.E2E_BUSINESS_PASSWORD,
        }
      : {
          email: deployed.E2E_DEVELOPER_EMAIL,
          secret: deployed.E2E_DEVELOPER_PASSWORD,
        };
  await signIn(page, account.email, account.secret);
  await expect(page).toHaveURL(/\/profile$/);
  return page.getByRole("heading", { level: 1 }).innerText();
}

async function submit(page: Page, button: string) {
  await page.getByLabel("Link to your work").fill("https://example.com/work");
  await page.getByLabel("Notes").fill("The fix is at the link.");
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByText("Review not done")).toBeVisible();
}

async function confirmPayment(page: Page, label: string) {
  await page.getByText(label).click();
  await page.getByRole("button", { name: "Yes, confirm" }).click();
}

launch("the full v1 path works on the site", async ({ page, browser }) => {
  const title = `Launch check ${crypto.randomUUID().slice(0, 8)}`;
  const developerContext = await browser.newContext();
  const developer = await developerContext.newPage();
  await enter(page, "business");
  const developerName = await enter(developer, "developer");

  await page.goto("/problems/new");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Description").fill("This is a test of the site.");
  await page.getByLabel("Done when").fill("The test ends.");
  await page.getByLabel("Reward in US dollars").fill("1");
  await page.getByLabel("Category").selectOption("other");
  await page.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(page, title)).toBeVisible();

  await developer.goto(page.url());
  await developer.getByLabel("Message to the business").fill("Test.");
  await developer.getByRole("button", { name: "Send application" }).click();
  await expect(developer.getByText(/^You applied /)).toBeVisible();

  await page.reload();
  await page.getByText(`Pick ${developerName}`).click();
  await page.getByRole("button", { name: "Confirm pick" }).click();
  await expect(page).toHaveURL(/\/jobs\//);
  const job = page.url();

  await developer.goto(job);
  await submit(developer, "Submit work");
  await page.reload();
  await page.getByLabel("What must change").fill("Send it again.");
  await page.getByRole("button", { name: "Request changes" }).click();
  await expect(page.getByText("Changes requested").first()).toBeVisible();
  await developer.reload();
  await submit(developer, "Resubmit work");

  await page.reload();
  await page.getByText("Accept work").click();
  await page.getByRole("button", { name: "Confirm acceptance" }).click();
  await expect(page.getByText("Payment not confirmed")).toBeVisible();
  await confirmPayment(page, "I sent the payment");
  await expect(page.getByText("You confirmed.")).toBeVisible();
  await developer.goto(job);
  await confirmPayment(developer, "I received the payment");
  await expect(
    developer.getByText("The business and the developer confirmed"),
  ).toBeVisible();

  await developer.goto("/profile");
  await expect(developer.getByRole("link", { name: title })).toBeVisible();
  await developerContext.close();
});
