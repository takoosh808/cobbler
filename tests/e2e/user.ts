import { expect, test as base, type Page } from "@playwright/test";
import { z } from "zod";
import {
  countMail,
  customTemplatesActive,
  newestLink,
  type LinkType,
} from "../mail";

const environment = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  TEST_MAIL_URL: z.url(),
});

function localStack() {
  const values = environment.parse(process.env);
  return {
    url: values.SUPABASE_URL,
    publishableKey: values.SUPABASE_PUBLISHABLE_KEY,
    mailUrl: values.TEST_MAIL_URL,
  };
}

interface Fixtures {
  readonly healthy: (page: Page) => void;
}

interface WorkerFixtures {
  readonly templates: undefined;
}

export const siteTest = base.extend<Fixtures>({
  healthy: [
    async ({ page }, provide) => {
      const failures: string[] = [];
      const watch = (watched: Page) => {
        watched.on("pageerror", (error) => failures.push(error.message));
        watched.on("response", (response) => {
          if (response.status() >= 500) {
            failures.push(`${String(response.status())} ${response.url()}`);
          }
        });
      };
      watch(page);
      await provide(watch);
      expect(failures).toEqual([]);
    },
    { auto: true },
  ],
});

export const test = siteTest.extend<object, WorkerFixtures>({
  templates: [
    async ({ browserName }, provide) => {
      await expect
        .poll(() => customTemplatesActive(localStack()), {
          message: `Custom email templates are active (${browserName})`,
          timeout: 60_000,
          intervals: [1000],
        })
        .toBe(true);
      await provide(undefined);
    },
    { scope: "worker", auto: true, timeout: 90_000 },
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

export function mailCount(email: string): Promise<number> {
  return countMail(localStack().mailUrl, email);
}

export async function emailLink(
  email: string,
  type: LinkType,
): Promise<string> {
  let link = "";
  await expect
    .poll(async () => {
      link = (await newestLink(localStack().mailUrl, email, type))?.href ?? "";
      return link;
    })
    .not.toBe("");
  return link;
}

export function heading(page: Page, name: string) {
  return page.getByRole("heading", { level: 1, name, exact: true });
}

export async function fillTicket(page: Page, current: string): Promise<void> {
  await page.getByLabel("Type", { exact: true }).selectOption("task");
  await page.getByLabel("Priority").selectOption("normal");
  await page.getByLabel("Current result").fill(current);
  await page.getByLabel("Expected result").fill("It works.");
}

export async function fitsViewport(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

export async function headerFitsLargeText(page: Page): Promise<void> {
  const viewport = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const banner = await page.getByRole("banner").boundingBox();
  expect(banner?.height).toBeLessThan(640);
  await page.setViewportSize(viewport);
  await page.reload();
}

export async function securityCheckPassed(page: Page): Promise<void> {
  await expect(page.locator('[name="cf-turnstile-response"]')).toHaveValue(/./);
}

export async function signUp(page: Page, person: Person): Promise<void> {
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("I confirm that I am 18 or older.").check();
  await securityCheckPassed(page);
  await page.getByRole("button", { name: "Send confirmation link" }).click();
  await expect(heading(page, "Look at your email")).toBeVisible();
}

export async function confirmEmail(page: Page, link: string): Promise<void> {
  await page.goto(link);
  await page.getByRole("button", { name: "Confirm email" }).click();
}

export async function finishAccount(
  page: Page,
  person: Person,
  trade?: string,
): Promise<void> {
  await expect(heading(page, "Finish your account")).toBeVisible();
  await page.getByLabel("My account type").selectOption(person.role);
  if (trade !== undefined) {
    await page.getByLabel("Business type").selectOption(trade);
  }
  await page.getByLabel("Display name").fill(person.name);
  await page.getByLabel("Password").fill(password);
  await page.getByLabel("I confirm that I am 18 or older.").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(heading(page, person.name)).toBeVisible();
}

export async function register(
  page: Page,
  person: Person,
  trade?: string,
): Promise<void> {
  await signUp(page, person);
  await confirmEmail(page, await emailLink(person.email, "email"));
  await finishAccount(page, person, trade);
}

export async function signIn(
  page: Page,
  email: string,
  secret: string = password,
): Promise<void> {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(secret);
  await securityCheckPassed(page);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("navigation").getByRole("link", { name: "Sign in" }),
  ).toBeVisible();
}
