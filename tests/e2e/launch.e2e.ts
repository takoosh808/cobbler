import { expect, type Page } from "@playwright/test";
import { z } from "zod";
import {
  fillTicket,
  fitsViewport,
  heading,
  newPerson,
  register,
  signIn,
  siteTest,
  test,
  type Role,
} from "./user";

const deployed = process.env["E2E_BASE_URL"]
  ? z
      .object({
        E2E_BASE_URL: z.url({ protocol: /^https$/ }),
        E2E_BUSINESS_EMAIL: z.email(),
        E2E_BUSINESS_PASSWORD: z.string().min(1),
        E2E_DEVELOPER_EMAIL: z.email(),
        E2E_DEVELOPER_PASSWORD: z.string().min(1),
      })
      .parse(process.env)
  : null;

const launch = deployed ? siteTest : test;

if (deployed) {
  launch.use({ baseURL: deployed.E2E_BASE_URL });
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

const link = "https://example.com/work";

async function expectFocus(page: Page, card: string, text: string) {
  const group = page.getByRole("group", { name: card, exact: true });
  await expect(group).toBeFocused();
  await expect(group).toContainText(text);
}

async function submit(page: Page, button: string) {
  await page.getByLabel("Link to your work").fill(link);
  await page.getByLabel("Notes").fill("The fix is at the link.");
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByText("Review not done")).toBeVisible();
}

async function confirmPayment(page: Page, label: string) {
  await page.getByText(label).click();
  await page.getByRole("button", { name: "Yes, confirm" }).click();
}

launch("the full v1 path works on the site", { tag: "@desktop" }, async ({
  page,
  browser,
  healthy,
}) => {
  const title = `Launch check ${crypto.randomUUID().slice(0, 8)}`;
  const developerContext = await browser.newContext();
  const developer = await developerContext.newPage();
  healthy(developer);
  await enter(page, "business");
  const developerName = await enter(developer, "developer");

  await page.goto("/problems/new");
  await page.getByLabel("Title").fill(title);
  await fillTicket(page, "This is a test of the site.");
  await page.getByLabel("Done when").fill("The test ends.");
  await page.getByLabel("Reward in US dollars").fill("1");
  await page.getByLabel("Category").selectOption("other");
  await page.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(page, title)).toBeVisible();

  await developer.goto(page.url());
  const message = developer.getByLabel("Message to the vendor");
  await message.fill("   ");
  await developer.getByRole("button", { name: "Send application" }).click();
  await expect(message).toBeFocused();
  await message.fill("Test.");
  await developer.getByRole("button", { name: "Send application" }).click();
  await expectFocus(developer, "Your application", "You applied");

  await page.reload();
  await page.getByText(`Pick ${developerName}`).click();
  await fitsViewport(page);
  await page.getByRole("button", { name: "Confirm pick" }).click();
  await expect(page).toHaveURL(/\/jobs\//);
  await expectFocus(page, "Next step", "must submit the work");
  const job = page.url();
  const step = page.locator('[aria-current="step"]');
  await expect(step).toContainText("Send the work");
  await expect(step).toContainText("Not done");

  await developer.goto(job);
  await submit(developer, "Submit work");
  await expectFocus(developer, "Next step", "must review your work");
  const deadline = /must review the work before .+ UTC/;
  await expect(developer.getByText(deadline)).toBeVisible();
  await fitsViewport(developer);
  await page.reload();
  await expect(page.getByText(deadline)).toBeVisible();
  await expect(page.getByRole("link", { name: link })).toHaveAttribute(
    "rel",
    "nofollow noopener noreferrer",
  );
  await page.getByLabel("What must change").fill("Send it again.");
  await page.getByRole("button", { name: "Request changes" }).click();
  await expect(
    page.getByRole("heading", { name: "Changes requested", level: 2, exact: true }),
  ).toBeVisible();
  await fitsViewport(page);
  await expectFocus(page, "Next step", "must resubmit the work");
  await developer.reload();
  await expect(developer.getByText("Send it again.")).toBeVisible();
  await submit(developer, "Resubmit work");

  await page.reload();
  await page.getByText("Accept work").click();
  await page.getByRole("button", { name: "Confirm acceptance" }).click();
  await expectFocus(page, "Payment", "Payment occurs outside this site");
  await confirmPayment(page, "I sent the payment");
  await expectFocus(page, "Payment", "You confirmed.");
  await fitsViewport(page);
  await developer.goto(job);
  await confirmPayment(developer, "I received the payment");
  await expect(
    developer.getByText("The vendor and the developer confirmed"),
  ).toBeVisible();

  await developer.goto("/profile");
  await expect(developer.getByRole("link", { name: title })).toBeVisible();
  await fitsViewport(developer);
  await developerContext.close();
});
