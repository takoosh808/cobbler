import type { JobStepError, PickError } from "./jobs";

export const stepMessages: Readonly<Record<JobStepError["code"], string>> = {
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "The other side of this job takes that step.",
  "not-found": "We could not find that job among yours.",
  "invalid-state":
    "This job has changed since you opened this page. Reload the page to see where it is now.",
  unavailable: "We could not save that. Try again in a moment.",
};

export const pickMessages: Readonly<Record<PickError["code"], string>> = {
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "Only the business that posted this problem can pick.",
  "not-found": "We could not find that problem among yours.",
  "problem-closed":
    "This problem is no longer open, so no one else can be picked. Reload the page.",
  "not-an-applicant": "That developer has not applied to this problem.",
  unavailable: "We could not pick the developer. Try again in a moment.",
};
