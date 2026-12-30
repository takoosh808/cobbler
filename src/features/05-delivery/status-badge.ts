import type { StatusBadgeProps } from "../../shared/ui";
import type { JobStatus } from "./rows";

export const jobBadges: Readonly<Record<JobStatus["state"], StatusBadgeProps>> =
  {
    picked: { tone: "pending", label: "Work not submitted" },
    submitted: { tone: "pending", label: "Review not done" },
    "changes-requested": { tone: "pending", label: "Changes requested" },
    accepted: { tone: "pending", label: "Payment not confirmed" },
    completed: { tone: "open", label: "Completed" },
    cancelled: { tone: "closed", label: "Cancelled" },
  };
