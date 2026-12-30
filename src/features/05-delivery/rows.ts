import { z } from "zod";
import type { Id } from "../../shared";

export interface Submission {
  readonly link: string;
  readonly notes: string;
  readonly revision: number;
}

export type PaymentConfirmedBy = "nobody" | "business" | "developer";

export type JobStatus =
  | { readonly state: "picked" }
  | { readonly state: "submitted"; readonly submission: Submission }
  | {
      readonly state: "changes-requested";
      readonly submission: Submission;
      readonly feedback: string;
    }
  | {
      readonly state: "accepted";
      readonly submission: Submission;
      readonly paymentConfirmedBy: PaymentConfirmedBy;
    }
  | {
      readonly state: "completed";
      readonly submission: Submission;
      readonly completedAt: string;
    };

export interface Job {
  readonly id: Id<"job">;
  readonly problemId: Id<"problem">;
  readonly businessId: Id<"account">;
  readonly businessName: string;
  readonly developerId: Id<"account">;
  readonly developerName: string;
  readonly title: string;
  readonly rewardUsd: number;
  readonly doneWhen: string;
  readonly pickedAt: string;
  readonly status: JobStatus;
}

export interface CompletedJob {
  readonly problemId: Id<"problem">;
  readonly businessId: Id<"account">;
  readonly businessName: string;
  readonly title: string;
  readonly rewardUsd: number;
  readonly completedAt: string;
}

export const jobColumns =
  "id, ordinal, problem_id, business_id, developer_id, state, revision, submission_link, submission_notes, feedback, business_confirmed_at, developer_confirmed_at, picked_at, completed_at, problem:problems(title, reward_usd, done_when), business:profiles!jobs_business_id_fkey(display_name), developer:profiles!jobs_developer_id_fkey(display_name)";

export const completedColumns =
  "ordinal, problem_id, business_id, completed_at, problem:problems(title, reward_usd), business:profiles!completed_jobs_business_id_fkey(display_name)";

const name = z.object({ display_name: z.string() });

const shared = z.object({
  id: z.uuid(),
  ordinal: z.int(),
  problem_id: z.uuid(),
  business_id: z.uuid(),
  developer_id: z.uuid(),
  picked_at: z.string(),
  problem: z.object({
    title: z.string(),
    reward_usd: z.int(),
    done_when: z.string(),
  }),
  business: name,
  developer: name,
});

const delivered = shared.extend({
  revision: z.int().positive(),
  submission_link: z.string(),
  submission_notes: z.string(),
});

export const jobRow = z.discriminatedUnion("state", [
  shared.extend({ state: z.literal("picked") }),
  delivered.extend({ state: z.literal("submitted") }),
  delivered.extend({
    state: z.literal("changes-requested"),
    feedback: z.string(),
  }),
  delivered.extend({
    state: z.literal("accepted"),
    business_confirmed_at: z.string().nullable(),
    developer_confirmed_at: z.string().nullable(),
  }),
  delivered.extend({
    state: z.literal("completed"),
    completed_at: z.string(),
  }),
]);

export const completedRow = z.object({
  ordinal: z.int(),
  problem_id: z.uuid(),
  business_id: z.uuid(),
  completed_at: z.string(),
  problem: z.object({ title: z.string(), reward_usd: z.int() }),
  business: name,
});

function toStatus(row: z.infer<typeof jobRow>): JobStatus {
  if (row.state === "picked") {
    return { state: "picked" };
  }
  const submission = {
    link: row.submission_link,
    notes: row.submission_notes,
    revision: row.revision,
  };
  switch (row.state) {
    case "submitted":
      return { state: "submitted", submission };
    case "changes-requested":
      return {
        state: "changes-requested",
        submission,
        feedback: row.feedback,
      };
    case "accepted":
      return {
        state: "accepted",
        submission,
        paymentConfirmedBy:
          row.business_confirmed_at !== null
            ? "business"
            : row.developer_confirmed_at !== null
              ? "developer"
              : "nobody",
      };
    case "completed":
      return {
        state: "completed",
        submission,
        completedAt: row.completed_at,
      };
  }
}

export function toJob(row: z.infer<typeof jobRow>): Job {
  return {
    id: { kind: "job", value: row.id },
    problemId: { kind: "problem", value: row.problem_id },
    businessId: { kind: "account", value: row.business_id },
    businessName: row.business.display_name,
    developerId: { kind: "account", value: row.developer_id },
    developerName: row.developer.display_name,
    title: row.problem.title,
    rewardUsd: row.problem.reward_usd,
    doneWhen: row.problem.done_when,
    pickedAt: row.picked_at,
    status: toStatus(row),
  };
}

export function toCompletedJob(
  row: z.infer<typeof completedRow>,
): CompletedJob {
  return {
    problemId: { kind: "problem", value: row.problem_id },
    businessId: { kind: "account", value: row.business_id },
    businessName: row.business.display_name,
    title: row.problem.title,
    rewardUsd: row.problem.reward_usd,
    completedAt: row.completed_at,
  };
}
