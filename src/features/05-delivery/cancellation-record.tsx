import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "../../shared/ui";
import { countCancelledJobs } from "./server";

export async function CancellationRecord({
  businessId,
}: {
  readonly businessId: string;
}) {
  const result = await countCancelledJobs(businessId);
  if (!result.ok && result.error.code === "unauthenticated") {
    return redirect("/sign-in");
  }
  if (result.ok && result.value === 0) {
    return null;
  }
  return (
    <Card title="Business record">
      <p>
        {result.ok
          ? `Jobs this business cancelled after work was submitted: ${String(result.value)}.`
          : "We could not check this business's record. Reload the page."}
      </p>
      <p>
        <Link className="text-link" href={`/profiles/${businessId}`}>
          View the business profile
        </Link>
      </p>
    </Card>
  );
}
