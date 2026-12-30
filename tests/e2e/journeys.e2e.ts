import { expect, type Page } from "@playwright/test";
import {
  emailLink,
  fillSignUp,
  fitsViewport,
  heading,
  mailCount,
  newPerson,
  password,
  register,
  signIn,
  signOut,
  signUp,
  test,
} from "./user";

const sentMessage = "If an account exists for that address, we sent an email.";

async function resendUntilDelivered(page: Page, email: string): Promise<void> {
  await expect(async () => {
    await page
      .getByRole("button", { name: "Resend confirmation email" })
      .click();
    await expect(page.getByText(sentMessage)).toBeVisible();
    expect(await mailCount(email)).toBe(2);
  }).toPass();
}

test("business and developer sign up, sign in and sign out", async ({
  page,
}) => {
  const business = newPerson("business");
  await page.goto("/");
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Sign up" })
    .click();
  await expect(heading(page, "Sign up")).toBeVisible();
  await fitsViewport(page);
  await signUp(page, business);
  await emailLink(business.email, "email");
  await resendUntilDelivered(page, business.email);

  const developer = newPerson("developer");
  await signUp(page, developer);
  await emailLink(developer.email, "email");
  await signIn(page, developer.email);
  await expect(page.getByText("Confirm your email first.")).toBeVisible();
  await resendUntilDelivered(page, developer.email);

  for (const person of [business, developer]) {
    await page.goto(await emailLink(person.email, "email"));
    await page.getByRole("link", { name: "View your profile" }).click();
    await expect(heading(page, person.name)).toBeVisible();
    await expect(page.getByRole("definition").first()).toHaveText(
      person.role === "business" ? "Business" : "Developer",
    );
    await signOut(page);
    await signIn(page, person.email, "not the password");
    await expect(
      page.getByText("The email or password is not correct."),
    ).toBeVisible();
    await signIn(page, person.email);
    await expect(heading(page, person.name)).toBeVisible();
    await signOut(page);
  }
});

test("sign up needs the age box to be checked", async ({ page }) => {
  const person = newPerson();
  const box = page.getByLabel("I confirm that I am 18 or older.");
  const create = page.getByRole("button", { name: "Create account" });
  await fillSignUp(page, person);
  await create.click();
  await expect(box).toHaveJSProperty("validity.valueMissing", true);
  await expect(heading(page, "Sign up")).toBeVisible();
  expect(await mailCount(person.email)).toBe(0);
  await box.check();
  await create.click();
  await expect(heading(page, "Check your email")).toBeVisible();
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
    const name = page.getByLabel("Display name");
    const bio = page.getByLabel("Bio");
    const website = page.getByLabel("Website");
    const save = page.getByRole("button", { name: "Save profile" });
    await name.fill("   ");
    await website.fill("http://example.com");
    await bio.fill("First line\nSecond line");
    await save.click();
    await expect(page.getByText("Check the highlighted fields.")).toBeVisible();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(website).toHaveAttribute("aria-invalid", "true");
    await expect(bio).toHaveValue("First line\nSecond line");
    await fitsViewport(page);
    await name.fill("Renamed Person");
    await website.fill(`https://example.com/${"a".repeat(150)}`);
    await save.click();
    await expect(page.getByText("Profile saved.")).toBeVisible();
    await page.getByRole("link", { name: "Back to my profile" }).click();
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
    await page.goto("/profiles/nonsense");
    await expect(heading(page, "Not found")).toBeVisible();
  },
);

test("a member resets a forgotten password", async ({ page }) => {
  const nextPassword = "a different battery staple";
  const person = newPerson();
  await register(page, person);
  await signOut(page);
  await page.goto("/reset-password");
  await page.getByRole("link", { name: "Request a new reset link" }).click();
  await expect(heading(page, "Reset your password")).toBeVisible();
  await page.getByLabel("Email").fill(person.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText(sentMessage)).toBeVisible();
  await fitsViewport(page);

  const link = await emailLink(person.email, "recovery");
  await page.goto(link);
  await expect(page).toHaveURL("/reset-password");
  const field = page.getByLabel("New password");
  const change = page.getByRole("button", { name: "Change password" });
  await field.fill(password);
  await change.click();
  await expect(
    page.getByText("Choose a password that is different"),
  ).toBeVisible();
  await field.fill(nextPassword);
  await change.click();
  await expect(heading(page, "Password changed")).toBeVisible();
  await signOut(page);
  await signIn(page, person.email, nextPassword);
  await expect(heading(page, person.name)).toBeVisible();
  await signOut(page);

  await page.goto(link);
  await expect(page).toHaveURL("/link-error");
  await expect(heading(page, "That link did not work")).toBeVisible();
  await fitsViewport(page);
  await page.getByLabel("Email").fill(person.email);
  await page.getByRole("button", { name: "Resend confirmation email" }).click();
  await expect(page.getByText(sentMessage)).toBeVisible();
});
