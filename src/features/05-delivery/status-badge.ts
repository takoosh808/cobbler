import type { StatusBadgeProps } from "../../shared/ui";
import type { JobStatus } from "./rows";

export const jobBadges: Readonly<Record<JobStatus["state"], StatusBadgeProps>> =
  {
    picked: { tone: "pending", label: "Waiting for work" },
    submitted: { tone: "pending", label: "Waiting for review" },
    "changes-requested": { tone: "pending", label: "Changes requested" },
    accepted: { tone: "pending", label: "Waiting for payment" },
    completed: { tone: "open", label: "Completed" },
    cancelled: { tone: "closed", label: "Cancelled" },
  };
