import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "../../shared/ui";
import { summarizeCancellations } from "./server";

export async function CancellationRecord({
  problemId,
  businessId,
}: {
  readonly problemId: string;
  readonly businessId: string;
}) {
  const result = await summarizeCancellations(problemId, businessId);
  if (!result.ok) {
    return result.error.code === "unauthenticated" ? (
      redirect("/sign-in")
    ) : (
      <Card title="Business record">
        <p>We could not load the record of this business. Reload the page.</p>
      </Card>
    );
  }
  const { count, onThisProblem, ownCancelledJobId } = result.value;
  if (count === 0 && ownCancelledJobId === null) {
    return null;
  }
  return (
    <Card title="Business record">
      {ownCancelledJobId ? (
        <p>
          The business cancelled your job on this problem.{" "}
          <Link className="text-link" href={`/jobs/${ownCancelledJobId.value}`}>
            Open the cancelled job
          </Link>
        </p>
      ) : null}
      {onThisProblem ? (
        <p>
          The business cancelled a job on this problem after submitted work. There
          was no resubmission after a change request.
        </p>
      ) : null}
      {count === 0 ? null : (
        <>
          <p>
            Jobs that this business cancelled after submitted work, with no
            resubmission after a change request: {String(count)}.
          </p>
          <p>
            <Link className="text-link" href={`/profiles/${businessId}`}>
              View the business profile
            </Link>
          </p>
        </>
      )}
    </Card>
  );
}
