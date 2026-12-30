import "server-only";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Card,
  FeedbackBlock,
  JobProgress,
  PaymentStatus,
  RewardBadge,
  StatusBadge,
  SubmissionBlock,
  type PaymentParty,
} from "../../shared/ui";
import { getMember, SiteShell } from "../01-accounts";
import { formatDate, formatReward, PageNotice } from "../03-problems";
import { ConfirmPaymentForm } from "./payment-form";
import { ReviewForms } from "./review-forms";
import type { Job } from "./rows";
import { deliveryLimits } from "./schemas";
import { getJob } from "./server";
import { jobBadges } from "./status-badge";
import { SubmitWorkForm } from "./submit-form";

function Waiting({ children }: { readonly children: string }) {
  return (
    <Card title="Next step">
      <p>{children}</p>
    </Card>
  );
}

function NextStep({
  job,
  viewer,
}: {
  readonly job: Job;
  readonly viewer: PaymentParty;
}) {
  const { status } = job;
  const jobId = job.id.value;
  switch (status.state) {
    case "picked":
      return viewer === "developer" ? (
        <SubmitWorkForm jobId={jobId} limits={deliveryLimits} />
      ) : (
        <Waiting>{`Waiting for ${job.developerName} to submit the work.`}</Waiting>
      );
    case "submitted":
      return viewer === "business" ? (
        <ReviewForms
          jobId={jobId}
          revision={status.submission.revision}
          noteLimit={deliveryLimits.changeNote}
        />
      ) : (
        <Waiting>{`Waiting for ${job.businessName} to review your work.`}</Waiting>
      );
    case "changes-requested":
      return viewer === "developer" ? (
        <SubmitWorkForm
          jobId={jobId}
          previous={status.submission}
          limits={deliveryLimits}
        />
      ) : (
        <Waiting>{`Waiting for ${job.developerName} to resubmit.`}</Waiting>
      );
    case "accepted":
      return (
        <PaymentStatus viewer={viewer} confirmedBy={status.paymentConfirmedBy}>
          {status.paymentConfirmedBy === viewer ? null : (
            <ConfirmPaymentForm
              jobId={jobId}
              label={
                viewer === "business"
                  ? "I sent the payment"
                  : "I received the payment"
              }
            />
          )}
        </PaymentStatus>
      );
    case "completed":
      return <PaymentStatus viewer={viewer} confirmedBy="both" />;
  }
}

export async function JobScreen({
  params,
}: {
  readonly params: Promise<{ readonly jobId: string }>;
}) {
  const member = await getMember();
  if (!member) {
    return (
      <PageNotice title="Job" message="Jobs are not available right now." />
    );
  }
  const { jobId } = await params;
  const result = await getJob(jobId);
  if (!result.ok) {
    switch (result.error.code) {
      case "unauthenticated":
        return redirect("/sign-in");
      case "not-found":
        return notFound();
      case "unavailable":
        return (
          <PageNotice
            title="Job"
            message="We could not load this job. Reload the page in a moment."
          />
        );
    }
  }
  const job = result.value;
  const viewer =
    job.businessId.value === member.id.value ? "business" : "developer";
  const { status } = job;
  return (
    <SiteShell>
      <Card title={job.title} titleAs="h1">
        <p className="badges">
          <RewardBadge reward={formatReward(job.rewardUsd)} />
          <StatusBadge {...jobBadges[status.state]} />
        </p>
        <dl className="details">
          <dt>Business</dt>
          <dd>
            <Link href={`/profiles/${job.businessId.value}`}>
              {job.businessName}
            </Link>
          </dd>
          <dt>Developer</dt>
          <dd>
            <Link href={`/profiles/${job.developerId.value}`}>
              {job.developerName}
            </Link>
          </dd>
          <dt>Done when</dt>
          <dd>{job.doneWhen}</dd>
          <dt>Picked</dt>
          <dd>{formatDate(job.pickedAt)}</dd>
          {status.state === "completed" ? (
            <>
              <dt>Completed</dt>
              <dd>{formatDate(status.completedAt)}</dd>
            </>
          ) : null}
        </dl>
        <p>
          <Link className="text-link" href={`/problems/${job.problemId.value}`}>
            View the problem
          </Link>
        </p>
      </Card>
      <JobProgress state={status.state} />
      {status.state === "changes-requested" ? (
        <FeedbackBlock feedback={status.feedback} />
      ) : null}
      {status.state === "picked" ? null : (
        <SubmissionBlock
          link={status.submission.link}
          notes={status.submission.notes}
        />
      )}
      <NextStep key={status.state} job={job} viewer={viewer} />
    </SiteShell>
  );
}
