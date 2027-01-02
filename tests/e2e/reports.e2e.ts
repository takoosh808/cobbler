import { expect, type Page } from "@playwright/test";
import {
  fillTicket,
  fitsViewport,
  heading,
  newPerson,
  register,
  signOut,
  test,
} from "./user";

async function send(page: Page, button: string) {
  await page.getByText(button).click();
  await page.getByLabel("Reason").selectOption("scam");
  await page.getByLabel("What happened?").fill("Asks for free work.");
  await fitsViewport(page);
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(
    page
      .locator("[data-focus-target]")
      .filter({ hasText: "We received your report." }),
  ).toBeFocused();
}

test("a member reports a problem and a person", { tag: "@desktop" }, async ({ page }) => {
  const title = `Fix report ${crypto.randomUUID().slice(0, 8)}`;
  await register(page, newPerson("business"));
  await page.goto("/problems/new");
  await page.getByLabel("Title").fill(title);
  await fillTicket(page, "The total is wrong.");
  await page.getByLabel("Done when").fill("The total is right.");
  await page.getByLabel("Reward in US dollars").fill("50");
  await page.getByLabel("Category").selectOption("other");
  await page.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(page, title)).toBeVisible();
  await expect(page.getByText("Report this problem")).toHaveCount(0);
  const problem = page.url();
  await signOut(page);

  await register(page, newPerson("developer"));
  await expect(page.getByText("Report this person")).toHaveCount(0);
  await page.goto(problem);
  await send(page, "Report this problem");
  await expect(page.getByText("We received your report.")).toBeVisible();
  await page.getByRole("link", { name: /^business / }).click();
  await send(page, "Report this person");
  await expect(page.getByText("We received your report.")).toBeVisible();
});

test("a visitor reads the terms and privacy pages", { tag: "@desktop" }, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/sign-up");
  const check = page.locator(".security-check");
  await expect(check).toHaveCSS("min-height", "140px");
  const footer = page.getByRole("navigation", { name: "Policies" });
  await footer.getByRole("link", { name: "Terms" }).click();
  await expect(heading(page, "Terms of use")).toBeVisible();
  await fitsViewport(page);
  await footer.getByRole("link", { name: "Privacy" }).click();
  await expect(heading(page, "Privacy")).toBeVisible();
  await fitsViewport(page);
});
