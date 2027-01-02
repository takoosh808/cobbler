import { expect, type Page } from "@playwright/test";
import {
  fillTicket,
  heading,
  newPerson,
  register,
  signIn,
  signOut,
  test,
} from "./user";

const postProblem = (page: Page) =>
  page.getByRole("button", { name: "Post problem" }).click();

test("typed text survives a failed send", { tag: "@desktop" }, async ({
  page,
  context,
  browser,
  healthy,
}) => {
  const vendor = newPerson("business");
  const title = `Keep ${crypto.randomUUID().slice(0, 8)}`;
  await register(page, vendor);

  await page.goto("/problems/new");
  await page.getByLabel("Title").fill(title);
  await fillTicket(page, "The total is wrong.");
  await page.getByLabel("Done when").fill("The total is right.");
  await page.getByLabel("Reward in US dollars").fill("150");
  await page.getByLabel("Category").selectOption("website");

  await page.route("**/problems/new", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await postProblem(page);
  await expect(page.getByText("The problem may not have been saved.")).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue(title);
  await page.unroute("**/problems/new");

  await context.clearCookies({ name: /auth-token/ });
  await postProblem(page);
  await expect(page.getByText("You are signed out.")).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue(title);
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "Sign in in a new tab" }).click();
  const other = await opened;
  healthy(other);
  await signIn(other, vendor.email);
  await expect(heading(other, vendor.name)).toBeVisible();
  await postProblem(page);
  await expect(heading(page, title)).toBeVisible();

  const scriptless = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await context.storageState(),
  });
  const plain = await scriptless.newPage();
  healthy(plain);
  await plain.goto("/profile/edit");
  await plain.getByLabel("Bio").fill("I sell bread.");
  await plain.getByLabel("Website").fill("https://xn--bcher-kva.example");
  await plain.getByRole("button", { name: "Save profile" }).click();
  await expect(plain.getByText("Correct the marked fields.")).toBeVisible();
  await expect(plain.getByLabel("Bio")).toHaveValue("I sell bread.");
  await expect(plain.getByLabel("Website")).toHaveValue(
    "https://xn--bcher-kva.example",
  );
  await scriptless.close();
});

test("an ended session post without script reaches sign in", async ({
  page,
  context,
  browser,
  healthy,
}) => {
  await register(page, newPerson("business"));

  for (const ending of ["cleared", "revoked"]) {
    const storageState = await context.storageState();
    const scriptless = await browser.newContext({
      javaScriptEnabled: false,
      storageState,
    });
    const plain = await scriptless.newPage();
    healthy(plain);
    await plain.goto("/profile/edit");
    await plain.getByLabel("Bio").fill("I sell bread.");
    if (ending === "cleared") {
      await scriptless.clearCookies();
    } else {
      const elsewhere = await browser.newContext({ storageState });
      const other = await elsewhere.newPage();
      healthy(other);
      await other.goto("/profile");
      await signOut(other);
      await elsewhere.close();
    }
    await plain.getByRole("button", { name: "Save profile" }).click();
    await expect(heading(plain, "Sign in")).toBeVisible();
    await expect(plain).toHaveURL("/sign-in");
    await scriptless.close();
  }
});
