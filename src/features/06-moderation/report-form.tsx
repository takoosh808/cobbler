"use client";

import {
  Button,
  FormError,
  FormStatus,
  SelectField,
  TextAreaField,
  type SelectOption,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { reportAction } from "./actions";
import type { ReportError, ReportTargetKind } from "./reports";

const titles: Readonly<Record<ReportTargetKind, string>> = {
  problem: "Report this problem",
  account: "Report this person",
  image: "Report this image",
};

const formMessages: Readonly<Record<ReportError["code"], string>> = {
  "invalid-input": "Correct the marked fields.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "You cannot send this report.",
  "not-found": "This item does not exist now. Reload the page.",
  "already-reported": "You sent a report about this before. It is still open.",
  "rate-limited":
    "You sent the maximum number of reports for 24 hours. Try again later.",
  unavailable: "Your report may not have been sent. Check before you send it again.",
};

export function ReportForm({
  kind,
  targetId,
  reasons,
  detailsLimit,
  title,
}: {
  readonly kind: ReportTargetKind;
  readonly targetId: string;
  readonly reasons: readonly SelectOption[];
  readonly detailsLimit: number;
  readonly title?: string | undefined;
}) {
  const { state, posted, pending, form } = useFormAction(reportAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const error = state.status === "failed" ? state.error : undefined;
  const typed = state.status === "failed" ? state.typed : undefined;
  const replayed = posted.status === "failed" ? posted.typed : undefined;
  const fields = error?.code === "invalid-input" ? error.fields : undefined;
  return (
    <details className="report">
      <summary className="button button--secondary report__toggle">
        {title ?? titles[kind]}
      </summary>
      <div className="card report__panel" data-focus-target="around">
        <FormStatus
          message={
            state.status === "sent"
              ? "We received your report. Only the site owner can read it."
              : undefined
          }
        />
        {state.status === "sent" ? null : (
          <form {...form} className="form">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="targetId" value={targetId} />
            <FormError message={error && formMessages[error.code]} signedOut={error?.code === "unauthenticated"} />
            <SelectField
              id={`report-reason-${targetId}`}
              key={replayed?.["reason"]}
              name="reason"
              label="Reason"
              options={reasons}
              defaultValue={typed?.["reason"]}
              placeholder="Select a reason"
              errors={fields?.reason ? ["Select a reason."] : undefined}
              required
            />
            <TextAreaField
              id={`report-details-${targetId}`}
              name="details"
              label="What happened?"
              hint={`Use ${String(detailsLimit)} characters or less.`}
              defaultValue={typed?.["details"]}
              maxLength={detailsLimit}
              errors={
                fields?.details
                  ? [
                      `Write ${String(detailsLimit)} visible characters or less. Do not use hidden characters.`,
                    ]
                  : undefined
              }
              required
            />
            <Button type="submit" pending={pending}>
              Send report
            </Button>
          </form>
        )}
      </div>
    </details>
  );
}
