import "server-only";
import Link from "next/link";
import { listSentProblems } from "../03-problems/server";

export async function SentJobsNotice() {
  const result = await listSentProblems({});
  const waiting = result.ok && result.value.items.length > 0;
  return (
    <p>
      <Link className="text-link" href="/sent-jobs">
        {waiting ? "Jobs sent to you wait for your answer" : "Jobs sent to you"}
      </Link>
    </p>
  );
}
