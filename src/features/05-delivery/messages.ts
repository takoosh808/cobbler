import type { JobStepError, PickError } from "./jobs";

export const stepMessages: Readonly<Record<JobStepError["code"], string>> = {
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "Only the other party in this job can do that step.",
  "not-found": "We could not find that job in your jobs.",
  "invalid-state":
    "This job changed after you opened this page. Reload the page to see its current status.",
  unavailable: "That may not have been saved. Check before you send it again.",
};

export const pickMessages: Readonly<Record<PickError["code"], string>> = {
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "Only the vendor who posted this problem can pick.",
  "not-found": "We could not find that problem in your problems.",
  "problem-closed":
    "This problem is not open now, so you cannot pick a developer. Reload the page.",
  "not-an-applicant": "That developer did not apply to this problem.",
  "rate-limited":
    "You reached the pick limit for 24 hours. The limit is 3 picks for one problem and 30 picks in total. Try again later.",
  unavailable: "The developer may not have been picked. Check before you try again.",
};
