import type { StatusBadgeProps } from "../../shared/ui";
import type { OwnApplication } from "./applications";

export function outcome({ job, problem }: OwnApplication): StatusBadgeProps {
  if (job) {
    if (job.cancelled) {
      return { tone: "closed", label: "Job cancelled" };
    }
    if (problem.direct) {
      return job.completed
        ? { tone: "closed", label: "Job completed" }
        : { tone: "open", label: "You accepted this job" };
    }
    return { tone: "open", label: "The vendor picked you" };
  }
  if (problem.state.status === "open") {
    return { tone: "pending", label: "No decision yet" };
  }
  return {
    tone: "closed",
    label: problem.state.taken ? "Not picked" : "Problem closed",
  };
}
