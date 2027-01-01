import "server-only";
import { ReportForm } from "./report-form";
import type { ReportReason, ReportTargetKind } from "./reports";
import { reportLimits, reportReasons } from "./schemas";

const reasonNames: Readonly<Record<ReportReason, string>> = {
  spam: "Spam",
  scam: "Scam",
  payment: "Payment problem",
  offensive: "Offensive content",
  other: "Other",
};

export function ReportSection({
  kind,
  targetId,
  title,
}: {
  readonly kind: ReportTargetKind;
  readonly targetId: string;
  readonly title?: string;
}) {
  return (
    <ReportForm
      kind={kind}
      targetId={targetId}
      title={title}
      reasons={reportReasons.map((value) => ({
        value,
        label: reasonNames[value],
      }))}
      detailsLimit={reportLimits.details}
    />
  );
}
