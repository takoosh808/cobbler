import { expect } from "vitest";
import { createProblemWith } from "../../src/features/03-problems/problems";
import { applyToProblemWith } from "../../src/features/04-applications/applications";
import { openSqlSession, runSql, type member } from "./stack";

export type Account = Awaited<ReturnType<typeof member>>;

export const problemFields = {
  title: "Fix checkout",
  description: "Broken.",
  doneWhen: "Works.",
  rewardUsd: 50,
  category: "website",
};

export const work = { link: "https://example.com/fix", notes: "Fixed it." };

export const failed = (code: string) => ({ ok: false, error: { code } });

export async function post(business: Account): Promise<string> {
  const made = await createProblemWith(business.client, problemFields);
  if (!made.ok) {
    throw new Error("Could not post a problem");
  }
  return made.value.id.value;
}

export async function postWithApplicants(
  business: Account,
  ...developers: Account[]
): Promise<string> {
  const id = await post(business);
  for (const developer of developers) {
    await applyToProblemWith(developer.client, id, { message: "Me." });
  }
  return id;
}

export async function raceAgainst<Value>(
  uncommitted: string,
  request: () => Promise<Value>,
): Promise<Value> {
  const holder = openSqlSession();
  await holder.run(`begin; ${uncommitted}`);
  let settled = false;
  const pending = request().finally(() => {
    settled = true;
  });
  await expect
    .poll(
      () =>
        settled ||
        runSql(
          "select exists (select 1 from pg_stat_activity where wait_event_type = 'Lock' and query like 'WITH pgrst_source%');",
        ) === "t",
      { timeout: 5000 },
    )
    .toBe(true);
  await holder.run("commit;");
  holder.end();
  return pending;
}
