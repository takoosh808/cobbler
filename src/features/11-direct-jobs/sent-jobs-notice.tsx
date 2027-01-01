import "server-only";
import Link from "next/link";
import { hasWaitingProblems } from "../03-problems/server";

export async function SentJobsNotice() {
  const result = await hasWaitingProblems();
  const waiting = result.ok && result.value;
  return (
    <p>
      <Link className="text-link" href="/sent-jobs">
        {waiting ? "Jobs sent to you wait for your answer" : "Jobs sent to you"}
      </Link>
    </p>
  );
}
