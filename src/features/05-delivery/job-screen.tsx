import "server-only";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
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
import {
  formatDate,
  formatReward,
  PageNotice,
  ticketLabel,
} from "../03-problems";
import { CancelJobForm } from "./cancel-form";
import { DeadlineNotice } from "./deadline-notice";
import { ConfirmPaymentForm } from "./payment-form";
import { ReviewForms } from "./review-forms";
import type { Job, JobStatus } from "./rows";
import { deliveryLimits } from "./schemas";
import { getJob } from "./server";
import { jobBadges } from "./status-badge";
import { SubmitWorkForm } from "./submit-form";

function Waiting({
  children,
  action,
}: {
  readonly children: string;
  readonly action?: ReactNode;
}) {
  return (
    <Card title="Next step" focusTarget="result">
      <p>{children}</p>
      {action}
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
        <Waiting action={<CancelJobForm
            jobId={jobId}
            recorded={false}
            unpaid={job.rewardUsd === null}
            direct={job.direct}
          />}>
          {`Next, ${job.developerName} must submit the work.`}
        </Waiting>
      );
    case "submitted":
      if (status.deadline.passed) {
        return null;
      }
      return viewer === "business" ? (
        <ReviewForms
          jobId={jobId}
          unpaid={job.rewardUsd === null}
          revision={status.submission.revision}
          noteLimit={deliveryLimits.changeNote}
        />
      ) : (
        <Waiting>{`Next, ${job.businessName} must review your work.`}</Waiting>
      );
    case "changes-requested":
      return viewer === "developer" ? (
        <SubmitWorkForm
          jobId={jobId}
          previous={status.submission}
          limits={deliveryLimits}
        />
      ) : (
        <Waiting
          action={
            status.deadline.passed ? (
              <CancelJobForm
                jobId={jobId}
                recorded
                unpaid={job.rewardUsd === null}
                direct={job.direct}
              />
            ) : null
          }
        >
          {`Next, ${job.developerName} must resubmit the work.`}
        </Waiting>
      );
    case "accepted":
      return (
        <PaymentStatus
          viewer={viewer}
          confirmedBy={status.paymentConfirmedBy}
          window={status.deadline.passed ? "passed" : "open"}
        >
          {status.deadline.passed ||
          status.paymentConfirmedBy === viewer ? null : (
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
      return status.paymentConfirmedBy === "not-applicable" ? (
        <Card title="Completed" focusTarget="result">
          <p>
            This job had no pay, for experience. There is no payment step.
          </p>
        </Card>
      ) : (
        <PaymentStatus
          viewer={viewer}
          confirmedBy={status.paymentConfirmedBy}
          window="final"
        />
      );
    case "cancelled":
      return (
        <Card title="Cancelled" focusTarget="result">
          <p>
            {job.businessName} cancelled this job
            {job.rewardUsd === null || job.direct
              ? "."
              : " and reopened the problem."}
          </p>
        </Card>
      );
  }
}

function delivered(status: JobStatus) {
  switch (status.state) {
    case "picked":
      return null;
    case "cancelled":
      return status.delivery;
    case "changes-requested":
      return { submission: status.submission, feedback: status.feedback };
    default:
      return { submission: status.submission, feedback: null };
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
      <PageNotice title="Job" message="Jobs are not available now." />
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
            message="We could not load this job. Wait a moment, then reload the page."
          />
        );
    }
  }
  const job = result.value;
  const viewer =
    job.businessId.value === member.id.value ? "business" : "developer";
  const { status } = job;
  const delivery = delivered(status);
  return (
    <SiteShell>
      <Card title={job.title} titleAs="h1">
        <p className="badges">
          <RewardBadge reward={formatReward(job.rewardUsd)} />
          <StatusBadge {...jobBadges[status.state]} />
        </p>
        <p className="meta">{ticketLabel(job.ticketNumber)}</p>
        <dl className="details">
          <dt>Vendor</dt>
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
          <dt>{job.direct ? "Accepted" : "Picked"}</dt>
          <dd>{formatDate(job.pickedAt)}</dd>
          {status.state === "cancelled" ? (
            <>
              <dt>Cancelled</dt>
              <dd>{formatDate(status.cancelledAt)}</dd>
            </>
          ) : null}
          {status.state === "completed" ? (
            <>
              <dt>Completed</dt>
              <dd>{formatDate(status.completedAt)}</dd>
            </>
          ) : null}
        </dl>
        <p>
          <Link className="text-link" href={`/problems/${job.problemId.value}`}>
            {job.direct ? "View the job that was sent" : "View the problem"}
          </Link>
        </p>
      </Card>
      {status.state === "cancelled" ? null : (
        <JobProgress
          state={status.state}
          direct={job.direct}
          unpaid={job.rewardUsd === null}
          paymentConfirmed={
            status.state === "completed" &&
            status.paymentConfirmedBy === "both"
          }
        />
      )}
      <DeadlineNotice job={job} />
      {delivery === null ? null : (
        <>
          {delivery.feedback === null ? null : (
            <FeedbackBlock feedback={delivery.feedback} />
          )}
          <SubmissionBlock
            link={delivery.submission.link}
            notes={delivery.submission.notes}
          />
        </>
      )}
      <NextStep key={status.state} job={job} viewer={viewer} />
    </SiteShell>
  );
}
