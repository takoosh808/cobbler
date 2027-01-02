import type { StatusBadgeProps } from "../../shared/ui";
import { jobBadges } from "../05-delivery/status-badge";
import type { ProblemSummary } from "./problems";

export function problemBadge({
  state,
  sentTo,
}: Pick<ProblemSummary, "state" | "sentTo">): StatusBadgeProps {
  if (sentTo?.job) {
    return jobBadges[sentTo.job];
  }
  if (state.status === "open") {
    return sentTo
      ? { tone: "pending", label: "Waiting for an answer" }
      : { tone: "open", label: "Open" };
  }
  if (sentTo?.refused) {
    return { tone: "closed", label: "Refused" };
  }
  if (state.taken) {
    return { tone: "closed", label: "Taken" };
  }
  return { tone: "closed", label: "Closed" };
}
