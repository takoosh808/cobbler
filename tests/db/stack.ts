import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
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
import { captchaToken } from "../fixtures";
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

const config = readFileSync(
  new URL("../../supabase/config.toml", import.meta.url),
  "utf8",
);
const projectId = /^project_id = "([^"]+)"/m.exec(config)?.[1] ?? "";

const psql = [
  "exec",
  "-i",
  `supabase_db_${projectId}`,
  "psql",
  "-U",
  "postgres",
  "-qtA",
  "-v",
  "ON_ERROR_STOP=1",
];

export function runSql(sql: string): string {
  return execFileSync("docker", psql, {
    input: sql,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}

export function openSqlSession() {
  const child = spawn("docker", psql, { stdio: ["pipe", "pipe", "inherit"] });
  child.stdout.setEncoding("utf8");
  return {
    run(sql: string): Promise<void> {
      return new Promise((resolve) => {
        let output = "";
        const read = (chunk: string) => {
          output += chunk;
          if (output.includes("done\n")) {
            child.stdout.off("data", read);
            resolve();
          }
        };
        child.stdout.on("data", read);
        child.stdin.write(`${sql}\nselect 'done';\n`);
      });
    },
    end(): void {
      child.stdin.end();
    },
  };
}

export async function raceAgainst<Value>(
  uncommitted: string,
  request: () => PromiseLike<Value>,
): Promise<Value> {
  const holder = openSqlSession();
  const tag = `race-${crypto.randomUUID()}`;
  await holder.run(`set application_name = '${tag}'; begin; ${uncommitted}`);
  const pending = Promise.resolve(request());
  await vi.waitFor(
    () => {
      const blocked = runSql(
        `select exists (select 1 from pg_stat_activity as waiting join pg_stat_activity as holding on holding.pid = any (pg_blocking_pids(waiting.pid)) where holding.application_name = '${tag}');`,
      );
      if (blocked !== "t") {
        throw new Error("The request is not waiting on the other transaction");
      }
    },
    { timeout: 5000, interval: 50 },
  );
  await holder.run("commit;");
  holder.end();
  return pending;
}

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

export function administrator(send: typeof fetch = fetch) {
  return createClient<Database>(stackConfig.url, stackConfig.secretKey, {
    auth,
    global: { fetch: send },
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
  const signedUp = await signUpWith(client, {
    email,
    confirmedAdult: true,
    captchaToken,
  });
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
