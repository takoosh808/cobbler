import { describe, expect, it } from "vitest";
import {
  isShownOnProfile,
  type Job,
  type JobStatus,
} from "../src/features/05-delivery";

const submission = { link: "https://example.com", notes: "done" };

function jobWith(status: JobStatus): Job {
  return {
    id: { kind: "job", value: "1" },
    problemId: { kind: "problem", value: "1" },
    developerId: { kind: "account", value: "1" },
    status,
  };
}

describe("isShownOnProfile", () => {
  it("shows completed jobs", () => {
    expect(isShownOnProfile(jobWith({ state: "completed", submission }))).toBe(
      true,
    );
  });

  it.each<JobStatus>([
    { state: "picked" },
    { state: "submitted", submission },
    { state: "changes-requested", submission, feedback: "again" },
    { state: "accepted", submission, paymentConfirmedBy: "business" },
  ])("hides $state jobs", (status) => {
    expect(isShownOnProfile(jobWith(status))).toBe(false);
  });
});
