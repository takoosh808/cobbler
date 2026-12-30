import { createClient } from "@supabase/supabase-js";
import { vi } from "vitest";
import { z } from "zod";
import {
  confirmEmailLinkWith,
  signUpWith,
  type Role,
} from "../../src/features/01-accounts/auth";
import { completeAccountWith } from "../../src/features/01-accounts/completion";
import type { Database } from "../../src/shared/database.types";
import {
  countMail,
  customTemplatesActive,
  newestLink,
  type LinkType,
} from "../mail";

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

await vi.waitFor(
  async () => {
    const stack = { ...stackConfig, mailUrl: environment.TEST_MAIL_URL };
    if (!(await customTemplatesActive(stack))) {
      throw new Error("The custom email templates are not active yet");
    }
  },
  { timeout: 60_000, interval: 1000 },
);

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

export function mailCount(email: string): Promise<number> {
  return countMail(environment.TEST_MAIL_URL, email);
}

export async function emailLink(email: string, type: LinkType) {
  return vi.waitFor(
    async () => {
      const link = await newestLink(environment.TEST_MAIL_URL, email, type);
      if (!link) {
        throw new Error(`No ${type} mail arrived`);
      }
      return {
        path: link.pathname,
        params: Object.fromEntries(link.searchParams),
      };
    },
    { timeout: 10_000, interval: 100 },
  );
}

export async function unfinished(
  send: typeof fetch = fetch,
  email: string = freshEmail(),
) {
  const client = visitor(send);
  const signedUp = await signUpWith(client, { email, confirmedAdult: true });
  const link = await emailLink(email, "email");
  const confirmed = await confirmEmailLinkWith(client, link.params);
  if (!signedUp.ok || !confirmed.ok) {
    throw new Error("Could not confirm an email address");
  }
  const { data } = await client.auth.getUser();
  return { client, email, id: data.user?.id ?? "" };
}

export async function member(role: Role, send: typeof fetch = fetch) {
  const account = await unfinished(send);
  const completed = await completeAccountWith(account.client, {
    password,
    role,
    displayName: role,
    confirmedAdult: true,
  });
  if (!completed.ok) {
    throw new Error("Could not complete an account");
  }
  return account;
}
