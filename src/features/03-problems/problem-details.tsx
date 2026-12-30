import Link from "next/link";
import { Card, RewardBadge, StatusBadge } from "../../shared/ui";
import { categoryNames, formatDate, formatReward } from "./format";
import type { Problem } from "./problems";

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
        Posted by{" "}
        <Link href={`/profiles/${problem.businessId.value}`}>
          {problem.businessName}
        </Link>{" "}
        on {formatDate(problem.postedAt)}
      </p>
      <dl className="details">
        <dt>Category</dt>
        <dd>{categoryNames[problem.category]}</dd>
        <dt>Description</dt>
        <dd>{problem.description}</dd>
        <dt>Done when</dt>
        <dd>{problem.doneWhen}</dd>
      </dl>
    </Card>
  );
}
