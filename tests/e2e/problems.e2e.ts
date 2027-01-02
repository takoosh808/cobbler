import { expect, type Page } from "@playwright/test";
import {
  fillTicket,
  expectFocus,
  fitsViewport,
  heading,
  newPerson,
  password,
  register,
  signIn,
  signOut,
  test,
  type Person,
} from "./user";

function newTitle(): string {
  return `Fix checkout ${crypto.randomUUID().slice(0, 8)}`;
}

async function post(page: Page, title: string, category: string) {
  await page.goto("/problems/new");
  await page.getByLabel("Title").fill(title);
  await fillTicket(page, "The total is wrong.");
  await page.getByLabel("Done when").fill("The total is right.");
  await page.getByLabel("Reward in US dollars").fill("150");
  await page.getByLabel("Category").selectOption(category);
  await page.getByRole("button", { name: "Post problem" }).click();
  await expect(heading(page, title)).toBeVisible();
}

async function apply(page: Page, message: string) {
  await page.getByLabel("Message to the vendor").fill(message);
  await page.getByRole("button", { name: "Send application" }).click();
}

async function enter(page: Page, person: Person) {
  await signIn(page, person.email, password);
  await expect(heading(page, person.name)).toBeVisible();
}

function nav(page: Page, name: string) {
  return page.getByRole("navigation").getByRole("link", { name });
}

test("a vendor posts, edits and closes its own problem", { tag: "@desktop" }, async ({
  page,
  context,
  browser,
  healthy,
}) => {
  const title = newTitle();
  await register(page, newPerson("business"));
  await nav(page, "My problems").click();
  await expect(page.getByText("No problems yet")).toBeVisible();
  await page.getByRole("link", { name: "Post a problem" }).click();
  await expect(heading(page, "Post a problem")).toBeVisible();
  await fitsViewport(page);
  await post(page, title, "website");

  await page.getByRole("link", { name: "Edit problem" }).click();
  await page.getByLabel("Title").fill(`${title} today`);
  await page.getByLabel("Reward in US dollars").fill("250");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(heading(page, `${title} today`)).toBeVisible();
  await expect(page.getByText("$250")).toBeVisible();

  const staleEdit = await context.newPage();
  healthy(staleEdit);
  await staleEdit.goto(`${page.url()}/edit`);
  const developerContext = await browser.newContext();
  const developer = await developerContext.newPage();
  healthy(developer);
  await register(developer, newPerson("developer"));
  await developer.goto(page.url());

  await page.getByText("Close problem").click();
  await fitsViewport(page);
  await page.getByRole("button", { name: "Close permanently" }).click();
  await expect(page.getByText(/^Closed /)).toBeVisible();
  await expectFocus(page, "Problem closed", "no new applications");
  await expect(page.getByRole("link", { name: "Edit problem" })).toHaveCount(
    0,
  );
  await staleEdit.getByRole("button", { name: "Save changes" }).click();
  await expect(
    staleEdit.getByText("This problem is closed. You cannot edit it."),
  ).toBeVisible();
  await expect(staleEdit.getByLabel("Title")).toHaveCount(0);

  await apply(developer, "Too late.");
  await expect(developer.getByText(/^Closed /)).toBeVisible();
  await expect(
    developer.getByRole("button", { name: "Send application" }),
  ).toHaveCount(0);
  await developerContext.close();
});

test("a developer filters open problems and applies once", { tag: "@desktop" }, async ({
  page,
  context,
  healthy,
}) => {
    const wanted = newTitle();
    const unwanted = newTitle();
    await register(page, newPerson("business"));
    await post(page, wanted, "data");
    await post(page, unwanted, "mobile");
    await signOut(page);

    await register(page, newPerson("developer"));
    await nav(page, "Problems").click();
    await expect(page.getByRole("link", { name: unwanted })).toBeVisible();
    await page.getByLabel("Category").selectOption("data");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL("/problems?category=data&type=");
    await expect(page.getByRole("link", { name: unwanted })).toHaveCount(0);
    await fitsViewport(page);
    await page.getByRole("link", { name: wanted }).click();
    await expect(heading(page, wanted)).toBeVisible();

    const second = await context.newPage();
    healthy(second);
    await second.goto(page.url());
    await apply(page, "I can fix this.");
    await expect(page.getByText(/^You applied /)).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Send application" }),
    ).toHaveCount(0);
    await apply(second, "Again.");
    await expect(
      second.getByText("You applied to this problem before."),
    ).toBeVisible();
    await second.close();

    await nav(page, "My applications").click();
    await expect(page.getByRole("link", { name: wanted })).toHaveCount(1);
    await expect(page.getByText("I can fix this.")).toBeVisible();
    await fitsViewport(page);
});

test("only the applicant and the posting business see an application", { tag: "@desktop" }, async ({
  page,
}) => {
  const title = newTitle();
  const message = `Pick me ${crypto.randomUUID()}`;
  const owner = newPerson("business");
  const applicant = newPerson("developer");
  await register(page, owner);
  await post(page, title, "other");
  const problem = page.url();
  await signOut(page);

  await register(page, applicant);
  await page.goto(problem);
  await apply(page, message);
  await expect(page.getByText(message)).toBeVisible();
  await signOut(page);

  await register(page, newPerson("developer"));
  await page.goto(problem);
  await expect(heading(page, title)).toBeVisible();
  await expect(page.getByText(message)).toHaveCount(0);
  await expect(page.getByText(applicant.name)).toHaveCount(0);
  await page.goto("/applications");
  await expect(heading(page, "My applications")).toBeVisible();
  await expect(page.getByText(message)).toHaveCount(0);
  await signOut(page);

  await enter(page, owner);
  await page.goto(problem);
  await expect(page.getByText(message)).toBeVisible();
  await expect(
    page.getByRole("link", { name: applicant.name }),
  ).toBeVisible();
  await fitsViewport(page);
  await signOut(page);

  await page.goto(problem);
  await expect(page).toHaveURL("/sign-in");
});

test("a stale edit without script stays refused when it is sent again", async ({
  page,
  context,
  browser,
  healthy,
}) => {
  const title = newTitle();
  await register(page, newPerson("business"));
  await post(page, title, "website");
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

  for (const _attempt of [1, 2]) {
    await stale.getByRole("button", { name: "Save changes" }).click();
    await expect(
      stale.getByText("This job changed after you opened this page."),
    ).toBeVisible();
  }
  await page.reload();
  await expect(heading(page, `${title} newer`)).toBeVisible();
  await scriptless.close();
});
