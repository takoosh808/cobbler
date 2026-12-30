import type { BrowserContext } from "@playwright/test";
import { z } from "zod";

const prefix = "base64-";
const session = z.looseObject({ expires_at: z.number() });

export async function sessionCookies(context: BrowserContext) {
  const cookies = await context.cookies();
  return cookies
    .filter(({ name }) => /-auth-token(\.\d+)?$/.test(name))
    .sort((first, second) => first.name.localeCompare(second.name));
}

async function readSession(context: BrowserContext) {
  const joined = (await sessionCookies(context))
    .map(({ value }) => value)
    .join("");
  const json = Buffer.from(joined.slice(prefix.length), "base64url");
  return session.parse(JSON.parse(json.toString("utf8")));
}

export async function sessionExpiry(context: BrowserContext): Promise<number> {
  return (await readSession(context)).expires_at;
}

export async function expireSession(context: BrowserContext): Promise<void> {
  const cookies = await sessionCookies(context);
  const expired = { ...(await readSession(context)), expires_at: 1 };
  const encoded = Buffer.from(JSON.stringify(expired)).toString("base64url");
  const value = `${prefix}${encoded}`;
  const size = Math.ceil(value.length / cookies.length);
  await context.addCookies(
    cookies.map((cookie, index) => ({
      ...cookie,
      value: value.slice(index * size, (index + 1) * size),
    })),
  );
}
