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

function approveProfessor(person: Person) {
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
      input: `update public.professors set approved_at = now() where account_id = (select id from public.profiles where display_name = '${person.name}');`,
    },
  );
}

async function apply(page: Page) {
  await page.getByLabel("Message to the vendor").fill("I can do it.");
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(page.getByText(/^You applied /)).toBeVisible();
}

function unique(title: string): string {
  return `${title} ${crypto.randomUUID().slice(0, 8)}`;
}

test("a developer finds a bug ticket and reads all of it before applying", { tag: "@desktop" }, async ({
  page: vendor,
  browser,
  healthy,
}) => {
  const title = unique("Cart fails");
  await register(vendor, newPerson("business"));
  await vendor.goto("/problems/new");
  await vendor.getByLabel("Title").fill(title);
  await fillTicket(vendor, "The cart is empty.");
  await vendor.getByLabel("Type", { exact: true }).selectOption("bug");
  await vendor.getByLabel("Priority").selectOption("high");
  await vendor.getByLabel("Steps to reproduce").fill("Open the cart.");
  await vendor.getByLabel("Done when").fill("The cart shows the items.");
  await vendor.getByLabel("Technology used").fill("Android");
  await vendor.getByLabel("Link (optional)").fill("https://example.com/log");
  await vendor.getByLabel("Reward in US dollars").fill("60");
  await vendor.getByLabel("Category").selectOption("mobile");
  await fitsViewport(vendor);
  await vendor.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(vendor, title)).toBeVisible();

  const context = await browser.newContext();
  const developer = await context.newPage();
  healthy(developer);
  await register(developer, newPerson("developer"));
  await developer.goto("/problems");
  await developer.getByLabel("Category").selectOption("mobile");
  await developer.getByLabel("Type", { exact: true }).selectOption("bug");
  await developer.getByRole("button", { name: "Apply filters" }).click();
  await expect(developer).toHaveURL("/problems?category=mobile&type=bug");
  await developer.getByRole("link", { name: title }).click();
  await expect(heading(developer, title)).toBeVisible();
  for (const text of [
    /Ticket \d{6}/,
    "The cart is empty.",
    "Open the cart.",
    "It works.",
    "The cart shows the items.",
    "Android",
    "https://example.com/log",
  ]) {
    await expect(developer.getByText(text)).toBeVisible();
  }
  await expect(developer.getByText("High", { exact: true })).toBeVisible();
  await fitsViewport(developer);
  await apply(developer);

  await vendor.reload();
  await vendor.getByRole("link", { name: "Edit problem" }).click();
  await expect(vendor.getByLabel("Expected result")).not.toBeEditable();
  await context.close();
});

test("an approved professor gets work done with no pay", { tag: "@desktop" }, async ({
  page: vendor,
  browser,
  healthy,
}) => {
  const title = unique("Class site");
  const professor = newPerson("business");
  const student = newPerson("developer");
  await register(vendor, professor);
  await expect(heading(vendor, professor.name)).toBeFocused();
  await vendor.getByLabel("Where you teach").fill("State college.");
  await vendor.getByRole("button", { name: "Ask to be a professor" }).click();
  await expect(vendor.getByText("has not approved it")).toBeVisible();
  await expectFocus(vendor, "Professor", "has not approved it");
  approveProfessor(professor);

  await vendor.goto("/problems/new");
  await vendor.getByLabel("Title").fill(title);
  await fillTicket(vendor, "There is no page.");
  await vendor.getByLabel("Done when").fill("The page is on.");
  await vendor.getByLabel("No pay: unpaid, for experience").check();
  await expect(vendor.getByLabel("Reward in US dollars")).toHaveCount(0);
  await vendor.getByLabel("Category").selectOption("website");
  await vendor.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(vendor, title)).toBeVisible();
  await expect(vendor.getByText("Unpaid, for experience")).toBeVisible();
  const problem = vendor.url();

  const context = await browser.newContext();
  const developer = await context.newPage();
  healthy(developer);
  await register(developer, student);
  await developer.goto(problem);
  await apply(developer);

  await vendor.reload();
  await vendor.getByText(`Pick ${student.name}`).click();
  await vendor.getByRole("button", { name: "Confirm pick" }).click();
  await expect(vendor).toHaveURL(/\/jobs\//);
  await developer.goto(vendor.url());
  await developer.getByLabel("Link to your work").fill("https://example.com/w");
  await developer.getByLabel("Notes").fill("Done.");
  await developer.getByRole("button", { name: "Submit work" }).click();
  await expect(developer.getByText("Review not done")).toBeVisible();

  await vendor.reload();
  await vendor.getByText("Accept work").click();
  await vendor.getByRole("button", { name: "Confirm acceptance" }).click();
  await expect(vendor.getByText("There is no payment step.")).toBeVisible();
  await expectFocus(vendor, "Completed", "no payment step");
  await expect(vendor.getByText("Confirm payment")).toHaveCount(0);
  await fitsViewport(vendor);

  await developer.goto("/profile");
  await expect(developer.getByRole("link", { name: title })).toBeVisible();
  await expect(developer.getByText("Unpaid, for experience")).toBeVisible();
  await developer.goto("/terms");
  await expect(
    developer.getByText("Unpaid projects are for learning."),
  ).toBeVisible();
  await context.close();
});
