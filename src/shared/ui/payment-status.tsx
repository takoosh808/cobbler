import type { ReactNode } from "react";
import { StatusBadge } from "./badge";
import { Card } from "./card";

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
  business: "Vendor",
  developer: "Developer",
};

const actions: Readonly<Record<PaymentParty, string>> = {
  business: "send the payment",
  developer: "receive the payment",
};

const nouns: Readonly<Record<PaymentParty, string>> = {
  business: "vendor",
  developer: "developer",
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
    return "The payment deadline passed. You cannot confirm now. The job will complete as delivered, payment unconfirmed.";
  }
  const other = viewer === "business" ? "developer" : "business";
  switch (confirmedBy) {
    case "both":
      return "The vendor and the developer confirmed the payment. The job is complete.";
    case "nobody":
      return `Payment occurs outside this site. Confirm after you ${actions[viewer]}.`;
    case viewer:
      return `You confirmed. Next, the ${nouns[other]} must confirm.`;
    default:
      return `The ${nouns[other]} confirmed. Confirm after you ${actions[viewer]}.`;
  }
}

export function PaymentStatus({
  viewer,
  confirmedBy,
  titleAs = "h2",
  window = "open",
  children,
}: PaymentStatusProps) {
  return (
    <Card title="Payment" titleAs={titleAs} focusTarget="result">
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
    </Card>
  );
}
