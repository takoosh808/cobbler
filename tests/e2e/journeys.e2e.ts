import { expect } from "@playwright/test";
import { expireSession, sessionCookies, sessionExpiry } from "./session";
import {
  confirmEmail,
  emailLink,
  finishAccount,
  fitsViewport,
  headerFitsLargeText,
  heading,
  mailCount,
  newPerson,
  password,
  register,
  securityCheckPassed,
  signIn,
  signOut,
  test,
} from "./user";

const sentMessage = "If an account exists for that address, we sent an email.";

test("business and developer sign up, sign in and sign out", { tag: "@desktop" }, async ({
  page,
}) => {
  const business = newPerson("business");
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "I need help" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("link", { name: "I can help" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("contentinfo")).toContainText(
    "a neighbor in need, is a friend indeed",
  );
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Sign up" })
    .click();
  await expect(heading(page, "Sign up")).toBeVisible();
  await fitsViewport(page);
  const box = page.getByLabel("I confirm that I am 18 or older.");
  const send = page.getByRole("button", { name: "Send confirmation link" });
  await page.getByLabel("Email").fill(business.email);
  await send.click();
  await expect(box).toHaveJSProperty("validity.valueMissing", true);
  expect(await mailCount(business.email)).toBe(0);
  await box.check();
  await securityCheckPassed(page);
  await send.click();
  await expect(heading(page, "Look at your email")).toBeVisible();

  const first = await emailLink(business.email, "email");
  await expect(async () => {
    await securityCheckPassed(page);
    await page
      .getByRole("button", { name: "Resend confirmation email" })
      .click();
    await expect(page.getByText(sentMessage)).toBeVisible();
    expect(await mailCount(business.email)).toBeGreaterThan(1);
  }).toPass();
  const link = await emailLink(business.email, "email");
  expect(link).not.toBe(first);

  expect((await page.request.head(link)).ok()).toBe(true);
  expect((await page.request.get(link)).ok()).toBe(true);
  await confirmEmail(page, link);
  await expect(heading(page, "Finish your account")).toBeVisible();
  await fitsViewport(page);
  await finishAccount(page, business);
  const role = page.locator('dt:text-is("Role") + dd');
  const menu = page.getByRole("navigation", { name: "Main" }).getByRole("link");
  await expect(role).toHaveText("Vendor");
  await expect(menu).toHaveText(["My problems", "Developers", "Jobs", "My profile"]);

  const cookies = await sessionCookies(page.context());
  expect(cookies.map(({ httpOnly }) => httpOnly)).not.toContain(false);
  await expireSession(page.context());
  await page.reload();
  await expect(heading(page, business.name)).toBeVisible();
  expect(await sessionExpiry(page.context())).toBeGreaterThan(1);

  await signOut(page);
  await confirmEmail(page, link);
  await expect(heading(page, "That link did not work")).toBeVisible();

  const developer = newPerson("developer");
  await register(page, developer);
  await expect(role).toHaveText("Developer");
  await expect(menu).toHaveText([
    "Problems",
    "Vendors",
    "My applications",
    "Jobs",
    "My profile",
  ]);
  await headerFitsLargeText(page);
  await signOut(page);

  for (const person of [business, developer]) {
    await signIn(page, person.email, "not the password");
    await expect(
      page.getByText("The email or password is not correct."),
    ).toBeVisible();
    await signIn(page, person.email, password);
    await expect(heading(page, person.name)).toBeVisible();
    await signOut(page);
  }
});

test(
  "a member edits only their own profile",
  { tag: "@desktop" },
  async ({ page }) => {
    const business = newPerson("business");
    await register(page, business);
    await page.goto("/profile");
    const link = page.getByRole("link", { name: "your profile link" });
    await expect(link).toHaveAttribute("href", /^\/profiles\//);
    const path = (await link.getAttribute("href")) ?? "";
    await signOut(page);
    for (const hidden of ["/profile", "/profile/edit", path]) {
      await page.goto(hidden);
      await expect(page).toHaveURL("/sign-in");
    }

    await register(page, newPerson("developer"));
    await page.goto("/profile");
    await page.getByRole("link", { name: "Edit profile" }).click();
    await page.getByLabel("Display name").fill("Renamed Person");
    await page.getByLabel("Bio").fill("First line\nSecond line");
    await page
      .getByLabel("Website")
      .fill(`https://example.com/${"a".repeat(150)}`);
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("We saved your profile.")).toBeVisible();
    await page.getByRole("link", { name: "Go to my profile" }).click();
    await expect(heading(page, "Renamed Person")).toBeVisible();
    await expect(page.getByText("Second line")).toBeVisible();
    await fitsViewport(page);

    await page.goto(path);
    await expect(heading(page, business.name)).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit profile" })).toHaveCount(
      0,
    );
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await fitsViewport(page);
  },
);

test("a member resets a forgotten password", { tag: "@desktop" }, async ({
  page,
}) => {
  const nextPassword = "a different battery staple";
  const person = newPerson();
  await register(page, person);
  await signOut(page);
  await page.goto("/reset-password");
  await page.getByRole("link", { name: "Request a new reset link" }).click();
  await expect(heading(page, "Reset your password")).toBeVisible();
  await page.getByLabel("Email").fill(person.email);
  await securityCheckPassed(page);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(sentMessage)).toBeVisible();
  await fitsViewport(page);

  const link = await emailLink(person.email, "recovery");
  const proceed = page.getByRole("button", { name: "Continue" });
  await page.goto(link);
  await proceed.click();
  await expect(page).toHaveURL("/reset-password");
  const field = page.getByLabel("New password");
  const change = page.getByRole("button", { name: "Change password" });
  await field.fill(password);
  await change.click();
  await expect(
    page.getByText("Select a password that is different"),
  ).toBeVisible();
  await field.fill(nextPassword);
  await change.click();
  await expect(heading(page, "Password changed")).toBeVisible();
  await signOut(page);
  await signIn(page, person.email, nextPassword);
  await expect(heading(page, person.name)).toBeVisible();
  await page.goto("/reset-password");
  await expect(field).toHaveCount(0);
  await signOut(page);

  await page.goto(link);
  await proceed.click();
  await expect(page).toHaveURL("/link-error");
  await expect(heading(page, "That link did not work")).toBeVisible();
  await fitsViewport(page);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Sign in" })
    .click();
  await expect(heading(page, "Sign in")).toBeVisible();
});
