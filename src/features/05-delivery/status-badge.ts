import type { StatusBadgeProps } from "../../shared/ui";
import type { JobStatus } from "./rows";

export const jobBadges: Readonly<Record<JobStatus["state"], StatusBadgeProps>> =
  {
    picked: { tone: "pending", label: "Work necessary" },
    submitted: { tone: "pending", label: "Review necessary" },
    "changes-requested": { tone: "pending", label: "Changes requested" },
    accepted: { tone: "pending", label: "Payment necessary" },
    completed: { tone: "open", label: "Completed" },
    cancelled: { tone: "closed", label: "Cancelled" },
  };
