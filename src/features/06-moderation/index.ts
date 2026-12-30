import type { Id } from "../../shared";

export type ReportTarget =
  | { readonly kind: "problem"; readonly id: Id<"problem"> }
  | { readonly kind: "account"; readonly id: Id<"account"> };

export interface Report {
  readonly id: Id<"report">;
  readonly reporterId: Id<"account">;
  readonly target: ReportTarget;
  readonly reason: string;
}
