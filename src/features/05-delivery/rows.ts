import { z } from "zod";
import type { Id } from "../../shared";

export interface Submission {
  readonly link: string;
  readonly notes: string;
  readonly revision: number;
}

export type PaymentConfirmedBy = "nobody" | "business" | "developer";

export type ConfirmedByBoth = PaymentConfirmedBy | "both";

export interface Deadline {
  readonly at: string;
  readonly passed: boolean;
}

export type JobStatus =
  | { readonly state: "picked" }
  | {
      readonly state: "submitted";
      readonly submission: Submission;
      readonly deadline: Deadline;
    }
  | {
      readonly state: "changes-requested";
      readonly submission: Submission;
      readonly feedback: string;
      readonly deadline: Deadline;
    }
  | {
      readonly state: "accepted";
      readonly submission: Submission;
      readonly paymentConfirmedBy: PaymentConfirmedBy;
      readonly deadline: Deadline;
    }
  | {
      readonly state: "completed";
      readonly submission: Submission;
      readonly completedAt: string;
      readonly paymentConfirmedBy: ConfirmedByBoth | "not-applicable";
    }
  | {
      readonly state: "cancelled";
      readonly cancelledAt: string;
      readonly delivery: {
        readonly submission: Submission;
        readonly feedback: string;
      } | null;
    };

export interface Job {
  readonly id: Id<"job">;
  readonly problemId: Id<"problem">;
  readonly businessId: Id<"account">;
  readonly businessName: string;
  readonly developerId: Id<"account">;
  readonly developerName: string;
  readonly ticketNumber: number;
  readonly title: string;
  readonly rewardUsd: number | null;
  readonly doneWhen: string;
  readonly direct: boolean;
  readonly pickedAt: string;
  readonly status: JobStatus;
}

export interface CompletedJob {
  readonly key: string;
  readonly problemId: Id<"problem"> | null;
  readonly businessId: Id<"account"> | null;
  readonly businessName: string;
  readonly title: string;
  readonly rewardUsd: number | null;
  readonly completedAt: string;
  readonly payment: "confirmed" | "unconfirmed" | "none";
  readonly private: boolean;
}

export interface CancelledJob {
  readonly id: Id<"cancelled-job">;
  readonly title: string;
  readonly cancelledAt: string;
  readonly private: boolean;
}

export const jobColumns =
  "id, ordinal, problem_id, business_id, developer_id, state, revision, submission_link, submission_notes, feedback, business_confirmed_at, developer_confirmed_at, picked_at, completed_at, deadline_at, is_overdue, cancelled_at, title, problem:problems(ticket_number, reward_usd, done_when, is_direct), business:profiles!jobs_business_id_fkey(display_name), developer:profiles!jobs_developer_id_fkey(display_name)";

export const completedColumns =
  "ordinal, problem_id, business_id, completed_at, payment_confirmed, title, reward_usd, business_name, private, business:profiles!completed_jobs_business_id_fkey(display_name)";

export const cancelledColumns = "id, ordinal, title, cancelled_at, private";

const name = z.object({ display_name: z.string() });

const shared = z.object({
  id: z.uuid(),
  ordinal: z.int(),
  problem_id: z.uuid(),
  business_id: z.uuid(),
  developer_id: z.uuid(),
  picked_at: z.string(),
  title: z.string(),
  problem: z.object({
    ticket_number: z.int(),
    reward_usd: z.int().nullable(),
    done_when: z.string(),
    is_direct: z.boolean(),
  }),
  business: name,
  developer: name,
});

const delivered = shared.extend({
  revision: z.int().positive(),
  submission_link: z.string(),
  submission_notes: z.string(),
});

const timed = delivered.extend({
  deadline_at: z.string(),
  is_overdue: z.boolean(),
});

const confirmations = {
  business_confirmed_at: z.string().nullable(),
  developer_confirmed_at: z.string().nullable(),
};

const cancelled = {
  state: z.literal("cancelled"),
  cancelled_at: z.string(),
};

export const jobRow = z.union([
  z.discriminatedUnion("state", [
    shared.extend({ state: z.literal("picked") }),
    timed.extend({ state: z.literal("submitted") }),
    timed.extend({
      state: z.literal("changes-requested"),
      feedback: z.string(),
    }),
    timed.extend({ state: z.literal("accepted"), ...confirmations }),
    delivered.extend({
      state: z.literal("completed"),
      completed_at: z.string(),
      ...confirmations,
    }),
  ]),
  delivered.extend({ ...cancelled, feedback: z.string() }),
  shared.extend({ ...cancelled, revision: z.literal(0) }),
]);

export const completedRow = z.object({
  ordinal: z.int(),
  problem_id: z.uuid().nullable(),
  business_id: z.uuid().nullable(),
  completed_at: z.string(),
  payment_confirmed: z.boolean(),
  title: z.string(),
  reward_usd: z.int().nullable(),
  business_name: z.string(),
  private: z.boolean(),
  business: name.nullable(),
});

type Row = z.infer<typeof jobRow>;

function toSubmission(row: {
  readonly submission_link: string;
  readonly submission_notes: string;
  readonly revision: number;
}): Submission {
  return {
    link: row.submission_link,
    notes: row.submission_notes,
    revision: row.revision,
  };
}

function toDeadline(row: {
  readonly deadline_at: string;
  readonly is_overdue: boolean;
}): Deadline {
  return { at: row.deadline_at, passed: row.is_overdue };
}

function confirmedBy(row: {
  readonly business_confirmed_at: string | null;
  readonly developer_confirmed_at: string | null;
}): PaymentConfirmedBy {
  return row.business_confirmed_at !== null
    ? "business"
    : row.developer_confirmed_at !== null
      ? "developer"
      : "nobody";
}

function toStatus(row: Row): JobStatus {
  switch (row.state) {
    case "picked":
      return { state: "picked" };
    case "submitted":
      return {
        state: "submitted",
        submission: toSubmission(row),
        deadline: toDeadline(row),
      };
    case "changes-requested":
      return {
        state: "changes-requested",
        submission: toSubmission(row),
        feedback: row.feedback,
        deadline: toDeadline(row),
      };
    case "accepted":
      return {
        state: "accepted",
        submission: toSubmission(row),
        paymentConfirmedBy: confirmedBy(row),
        deadline: toDeadline(row),
      };
    case "completed":
      return {
        state: "completed",
        submission: toSubmission(row),
        completedAt: row.completed_at,
        paymentConfirmedBy:
          row.problem.reward_usd === null
            ? "not-applicable"
            : row.business_confirmed_at !== null &&
                row.developer_confirmed_at !== null
              ? "both"
              : confirmedBy(row),
      };
    case "cancelled":
      return {
        state: "cancelled",
        cancelledAt: row.cancelled_at,
        delivery:
          "submission_link" in row
            ? { submission: toSubmission(row), feedback: row.feedback }
            : null,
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
    ticketNumber: row.problem.ticket_number,
    title: row.title,
    rewardUsd: row.problem.reward_usd,
    doneWhen: row.problem.done_when,
    direct: row.problem.is_direct,
    pickedAt: row.picked_at,
    status: toStatus(row),
  };
}

export function toCompletedJob(
  row: z.infer<typeof completedRow>,
): CompletedJob {
  return {
    key: String(row.ordinal),
    problemId:
      row.problem_id === null
        ? null
        : { kind: "problem", value: row.problem_id },
    businessId:
      row.business_id === null
        ? null
        : { kind: "account", value: row.business_id },
    businessName: row.business?.display_name ?? row.business_name,
    title: row.title,
    rewardUsd: row.reward_usd,
    completedAt: row.completed_at,
    payment:
      row.reward_usd === null
        ? "none"
        : row.payment_confirmed
          ? "confirmed"
          : "unconfirmed",
    private: row.private,
  };
}

export const cancelledRow = z.object({
  id: z.uuid(),
  ordinal: z.int(),
  title: z.string(),
  cancelled_at: z.string(),
  private: z.boolean(),
});

export function toCancelledJob(
  row: z.infer<typeof cancelledRow>,
): CancelledJob {
  return {
    id: { kind: "cancelled-job", value: row.id },
    title: row.title,
    cancelledAt: row.cancelled_at,
    private: row.private,
  };
}
