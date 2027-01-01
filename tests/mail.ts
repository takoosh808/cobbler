import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { captchaToken } from "./fixtures";

export type LinkType = "email" | "recovery";

export interface Stack {
  readonly url: string;
  readonly publishableKey: string;
  readonly mailUrl: string;
}

const search = z.object({ messages: z.array(z.object({ ID: z.string() })) });
const message = z.object({ HTML: z.string() });

async function readMail(mailUrl: string, path: string): Promise<unknown> {
  const response = await fetch(new URL(path, mailUrl));
  return response.json();
}

async function mailTo(mailUrl: string, email: string) {
  const query = encodeURIComponent(`to:${email}`);
  const path = `/api/v1/search?query=${query}`;
  return search.parse(await readMail(mailUrl, path)).messages;
}

export async function countMail(
  mailUrl: string,
  email: string,
): Promise<number> {
  return (await mailTo(mailUrl, email)).length;
}

export async function newestLink(
  mailUrl: string,
  email: string,
  type: LinkType,
): Promise<URL | null> {
  for (const { ID } of await mailTo(mailUrl, email)) {
    const path = `/api/v1/message/${ID}`;
    const { HTML } = message.parse(await readMail(mailUrl, path));
    const href = /href="([^"]+)"/.exec(HTML)?.[1]?.replaceAll("&amp;", "&");
    const link = href ? new URL(href) : null;
    if (link?.searchParams.get("type") === type) {
      return link;
    }
  }
  return null;
}

export async function customTemplatesActive(stack: Stack): Promise<boolean> {
  const client = createClient(stack.url, stack.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = `probe-${crypto.randomUUID()}@example.test`;
  const signup = await client.auth.signUp({
    email,
    password: crypto.randomUUID(),
    options: { captchaToken },
  });
  if (signup.error) {
    return false;
  }
  const confirmation = await newestLink(stack.mailUrl, email, "email");
  const token = confirmation?.searchParams.get("token_hash");
  if (!token) {
    return false;
  }
  const verified = await client.auth.verifyOtp({ token_hash: token, type: "email" });
  if (verified.error) {
    return false;
  }
  const reset = await client.auth.resetPasswordForEmail(email, { captchaToken });
  if (reset.error) {
    return false;
  }
  return (await newestLink(stack.mailUrl, email, "recovery")) !== null;
}
