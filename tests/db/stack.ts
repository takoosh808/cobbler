import { createClient } from "@supabase/supabase-js";
import { vi } from "vitest";
import { z } from "zod";
import {
  confirmEmailLinkWith,
  signUpWith,
  type Role,
} from "../../src/features/01-accounts/auth";
import type { Database } from "../../src/shared/database.types";

const environment = z
  .object({
    TEST_SUPABASE_URL: z.url(),
    TEST_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    TEST_SUPABASE_SECRET_KEY: z.string().min(1),
    TEST_MAIL_URL: z.url(),
  })
  .parse(process.env);

const auth = {
  persistSession: false,
  autoRefreshToken: false,
  flowType: "pkce",
} as const;

export const stackConfig = {
  url: environment.TEST_SUPABASE_URL,
  publishableKey: environment.TEST_SUPABASE_PUBLISHABLE_KEY,
  secretKey: environment.TEST_SUPABASE_SECRET_KEY,
};

export function visitor(send: typeof fetch = fetch) {
  return createClient<Database>(stackConfig.url, stackConfig.publishableKey, {
    auth,
    global: { fetch: send },
  });
}

export function administrator() {
  return createClient<Database>(stackConfig.url, stackConfig.secretKey, {
    auth,
  });
}

export const password = "correct horse battery";

export function freshEmail(): string {
  return `${crypto.randomUUID()}@example.test`;
}

const search = z.object({ messages: z.array(z.object({ ID: z.string() })) });
const message = z.object({ HTML: z.string() });

async function readMail(path: string): Promise<unknown> {
  const response = await fetch(new URL(path, environment.TEST_MAIL_URL));
  return response.json();
}

export async function mailCount(email: string): Promise<number> {
  const found = search.parse(
    await readMail(`/api/v1/search?query=to:${encodeURIComponent(email)}`),
  );
  return found.messages.length;
}

async function findLink(email: string, type: "email" | "recovery") {
  const found = search.parse(
    await readMail(`/api/v1/search?query=to:${encodeURIComponent(email)}`),
  );
  for (const { ID } of found.messages) {
    const { HTML } = message.parse(await readMail(`/api/v1/message/${ID}`));
    const href = /href="([^"]+)"/.exec(HTML)?.[1]?.replaceAll("&amp;", "&");
    const link = href ? new URL(href) : null;
    if (link?.searchParams.get("type") === type) {
      return {
        path: link.pathname,
        params: Object.fromEntries(link.searchParams),
      };
    }
  }
  return null;
}

export async function emailLink(email: string, type: "email" | "recovery") {
  return vi.waitFor(
    async () => {
      const link = await findLink(email, type);
      if (!link) {
        throw new Error(`No ${type} mail arrived`);
      }
      return link;
    },
    { timeout: 10_000, interval: 100 },
  );
}

export async function member(role: Role, send: typeof fetch = fetch) {
  const client = visitor(send);
  const email = freshEmail();
  const signedUp = await signUpWith(client, {
    email,
    password,
    role,
    displayName: role,
    confirmedAdult: true,
  });
  const link = await emailLink(email, "email");
  const confirmed = await confirmEmailLinkWith(client, link.params);
  if (!signedUp.ok || !confirmed.ok) {
    throw new Error("Could not create a confirmed member");
  }
  const { data } = await client.auth.getUser();
  return { client, email, id: data.user?.id ?? "" };
}
