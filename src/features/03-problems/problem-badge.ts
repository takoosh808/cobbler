import type { StatusBadgeProps } from "../../shared/ui";
import type { ProblemSummary } from "./problems";

export function problemBadge({
  state,
  sentTo,
}: Pick<ProblemSummary, "state" | "sentTo">): StatusBadgeProps {
  if (state.status === "open") {
    return sentTo
      ? { tone: "pending", label: "Waiting for an answer" }
      : { tone: "open", label: "Open" };
  }
  if (sentTo?.refused) {
    return { tone: "closed", label: "Refused" };
  }
  if (state.taken) {
    return { tone: "closed", label: sentTo ? "Accepted" : "Taken" };
  }
  return { tone: "closed", label: "Closed" };
}
