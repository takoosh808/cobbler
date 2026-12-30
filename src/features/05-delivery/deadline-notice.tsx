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
}: Job): string | null {
  switch (status.state) {
    case "picked":
      return `No deadline yet. ${businessName} can cancel the job until work is submitted.`;
    case "submitted":
    case "changes-requested":
    case "accepted": {
      const at = `${moment.format(new Date(status.deadline.at))} UTC`;
      if (status.state === "changes-requested") {
        return status.deadline.passed
          ? `The deadline to resubmit was ${at}. ${businessName} can now cancel the job. Work can be resubmitted until then.`
          : `Resubmit by ${at}. After that, ${businessName} can cancel the job.`;
      }
      if (status.deadline.passed) {
        return `The deadline was ${at}. This job updates within a few minutes. Reload the page.`;
      }
      return status.state === "submitted"
        ? `${businessName} has until ${at} to review. After that the work is accepted automatically.`
        : `Both sides have until ${at} to confirm payment. After that the job completes as delivered, payment unconfirmed.`;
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
