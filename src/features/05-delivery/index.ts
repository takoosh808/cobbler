import type { Id } from "../../shared";

export interface Submission {
  readonly link: string;
  readonly notes: string;
}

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
      readonly paymentConfirmedBy: "nobody" | "business" | "developer";
    }
  | { readonly state: "completed"; readonly submission: Submission };

export interface Job {
  readonly id: Id<"job">;
  readonly problemId: Id<"problem">;
  readonly developerId: Id<"account">;
  readonly status: JobStatus;
}

export function isShownOnProfile(job: Job): boolean {
  return job.status.state === "completed";
}
