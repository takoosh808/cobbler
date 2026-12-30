import { expect, test as base, type Page } from "@playwright/test";
import { z } from "zod";

export const test = base.extend<{ readonly healthy: undefined }>({
  healthy: [
    async ({ page }, provide) => {
      const failures: string[] = [];
      page.on("pageerror", (error) => failures.push(error.message));
      page.on("response", (response) => {
        if (response.status() >= 500) {
          failures.push(`${String(response.status())} ${response.url()}`);
        }
      });
      await provide(undefined);
      expect(failures).toEqual([]);
    },
    { auto: true },
  ],
});

export const password = "correct horse battery";

export type Role = "business" | "developer";

export interface Person {
  readonly role: Role;
  readonly name: string;
  readonly email: string;
}

export function newPerson(role: Role = "developer"): Person {
  const id = crypto.randomUUID();
  return { role, name: `${role} ${id.slice(0, 8)}`, email: `${id}@example.test` };
}

const mailServer = z.url().parse(process.env["TEST_MAIL_URL"]);
const search = z.object({ messages: z.array(z.object({ ID: z.string() })) });
const message = z.object({ HTML: z.string() });

async function readMail(path: string): Promise<unknown> {
  const response = await fetch(new URL(path, mailServer));
  return response.json();
}

async function mailTo(email: string) {
  const query = encodeURIComponent(`to:${email}`);
  return search.parse(await readMail(`/api/v1/search?query=${query}`)).messages;
}

export async function mailCount(email: string): Promise<number> {
  return (await mailTo(email)).length;
}

async function findLink(email: string, type: "email" | "recovery") {
  for (const { ID } of await mailTo(email)) {
    const { HTML } = message.parse(await readMail(`/api/v1/message/${ID}`));
    const href = /href="([^"]+)"/.exec(HTML)?.[1]?.replaceAll("&amp;", "&");
    if (href && new URL(href).searchParams.get("type") === type) {
      return href;
    }
  }
  return "";
}

export async function emailLink(
  email: string,
  type: "email" | "recovery",
): Promise<string> {
  let link = "";
  await expect
    .poll(async () => (link = await findLink(email, type)))
    .not.toBe("");
  return link;
}

export function heading(page: Page, name: string) {
  return page.getByRole("heading", { level: 1, name, exact: true });
}

export async function fitsViewport(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

export async function fillSignUp(page: Page, person: Person): Promise<void> {
  await page.goto("/sign-up");
  await page.getByLabel("I am signing up as a").selectOption(person.role);
  await page.getByLabel("Display name").fill(person.name);
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(password);
}

export async function signUp(page: Page, person: Person): Promise<void> {
  await fillSignUp(page, person);
  await page.getByLabel("I confirm that I am 18 or older.").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(heading(page, "Check your email")).toBeVisible();
}

export async function register(page: Page, person: Person): Promise<void> {
  await signUp(page, person);
  await page.goto(await emailLink(person.email, "email"));
  await expect(page.getByText("You are signed in.")).toBeVisible();
}

export async function signIn(
  page: Page,
  email: string,
  secret: string = password,
): Promise<void> {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(secret);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("navigation").getByRole("link", { name: "Sign in" }),
  ).toBeVisible();
}
