import {
  createProblemWith,
  updateProblemWith,
} from "../../src/features/03-problems/problems";
import { applyToProblemWith } from "../../src/features/04-applications/applications";
import type { member } from "./stack";

export type Account = Awaited<ReturnType<typeof member>>;

export const problemFields = {
  type: "task",
  priority: "normal",
  expectedResult: "It works.",
  title: "Fix checkout",
  description: "Broken.",
  doneWhen: "Works.",
  rewardUsd: 50,
  category: "website",
};

export const work = (revision: number) => ({
  revision,
  link: "https://example.com/fix",
  notes: "Fixed it.",
});

export const failed = (code: string) => ({ ok: false, error: { code } });

export async function saveLatest(
  business: Account,
  id: string,
  input: unknown,
) {
  const { data } = await business.client
    .from("problems")
    .select("updated_at")
    .eq("id", id)
    .maybeSingle();
  return updateProblemWith(business.client, id, data?.updated_at, input);
}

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
    await applyToProblemWith(developer.client, id, {
      message: "Me.",
      termsVersion: 1,
    });
  }
  return id;
}
