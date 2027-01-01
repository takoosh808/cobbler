import { Card } from "../../shared/ui";
import type { Job } from "./rows";

const moment = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function describeDeadline({
  status,
  businessName,
  rewardUsd,
}: Job): string | null {
  switch (status.state) {
    case "picked":
      return `There is no deadline yet. ${businessName} can cancel the job until the developer submits work.`;
    case "submitted":
    case "changes-requested":
    case "accepted": {
      const at = `${moment.format(new Date(status.deadline.at))} UTC`;
      if (status.state === "changes-requested") {
        return status.deadline.passed
          ? `The deadline to resubmit was ${at}. ${businessName} can now cancel the job. The developer can resubmit the work until the vendor cancels the job.`
          : `Resubmit by ${at}. After that, ${businessName} can cancel the job.`;
      }
      if (status.deadline.passed) {
        return `The deadline was ${at}. The system updates this job in a few minutes. Reload the page.`;
      }
      return status.state === "submitted"
        ? `${businessName} must review the work before ${at}. After that, the system ${rewardUsd === null ? "completes the job" : "accepts the work"} automatically.`
        : `The vendor and the developer must confirm payment before ${at}. After that, the job completes as delivered, payment unconfirmed.`;
    }
    case "completed":
    case "cancelled":
      return null;
  }
}

export function DeadlineNotice({ job }: { readonly job: Job }) {
  const text = describeDeadline(job);
  return text === null ? null : (
    <Card title="Deadline">
      <p>{text}</p>
    </Card>
  );
}
