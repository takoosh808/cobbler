import Link from "next/link";
import { Card, RewardBadge, StatusBadge } from "../../shared/ui";
import { formatDate, formatReward, ticketLabel } from "./format";
import type { Problem } from "./problems";
import { TicketFields } from "./ticket-fields";

export function ProblemDetails({ problem }: { readonly problem: Problem }) {
  return (
    <Card title={problem.title} titleAs="h1">
      <p className="badges">
        <RewardBadge reward={formatReward(problem.rewardUsd)} />
        <StatusBadge
          {...(problem.state.status === "open"
            ? { tone: "open", label: "Open" }
            : {
                tone: "closed",
                label: problem.state.taken
                  ? "Taken"
                  : `Closed ${formatDate(problem.state.closedAt)}`,
              })}
        />
      </p>
      <p className="meta">
        {ticketLabel(problem.ticketNumber)} · Posted by{" "}
        <Link href={`/profiles/${problem.businessId.value}`}>
          {problem.businessName}
        </Link>{" "}
        on {formatDate(problem.postedAt)}
      </p>
      <TicketFields
        category={problem.category}
        description={problem.description}
        doneWhen={problem.doneWhen}
        ticket={problem.ticket}
      />
    </Card>
  );
}
