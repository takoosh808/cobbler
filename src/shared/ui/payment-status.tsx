import type { ReactNode } from "react";
import { StatusBadge } from "./badge";

export type PaymentParty = "business" | "developer";

export interface PaymentStatusProps {
  readonly viewer: PaymentParty;
  readonly confirmedBy: "nobody" | PaymentParty | "both";
  readonly titleAs?: "h2" | "h3";
  readonly window?: "open" | "passed" | "final";
  readonly children?: ReactNode;
}

const parties: readonly PaymentParty[] = ["business", "developer"];

const partyNames: Readonly<Record<PaymentParty, string>> = {
  business: "Business",
  developer: "Developer",
};

const actions: Readonly<Record<PaymentParty, string>> = {
  business: "sent the payment",
  developer: "received the payment",
};

function summary(
  viewer: PaymentParty,
  confirmedBy: PaymentStatusProps["confirmedBy"],
  window: "open" | "passed" | "final",
): string {
  if (window === "final" && confirmedBy !== "both") {
    return "The payment deadline passed, so the job completed as delivered, payment unconfirmed.";
  }
  if (window === "passed") {
    return "The payment deadline passed and confirmations are closed. The job will complete as delivered, payment unconfirmed.";
  }
  const other = viewer === "business" ? "developer" : "business";
  switch (confirmedBy) {
    case "both":
      return "Both sides confirmed the payment. The job is complete.";
    case "nobody":
      return `Payment happens off the site. Confirm once you have ${actions[viewer]}.`;
    case viewer:
      return `You confirmed. Waiting for the ${other} to confirm.`;
    default:
      return `The ${other} confirmed. Confirm once you have ${actions[viewer]}.`;
  }
}

export function PaymentStatus({
  viewer,
  confirmedBy,
  titleAs: Title = "h2",
  window = "open",
  children,
}: PaymentStatusProps) {
  return (
    <div className="card">
      <Title>Payment</Title>
      <p>{summary(viewer, confirmedBy, window)}</p>
      <ul className="payment">
        {parties.map((party) => (
          <li key={party} className="payment__party">
            <span>
              {partyNames[party]}
              {party === viewer ? " (you)" : ""}
            </span>
            <StatusBadge
              {...(confirmedBy === "both" || confirmedBy === party
                ? { tone: "open", label: "Confirmed" }
                : { tone: "pending", label: "Not confirmed yet" })}
            />
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
