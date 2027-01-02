import type {
  ProblemCategory,
  TicketHeading,
  TicketPriority,
  TicketType,
} from "./problems";

export const categoryNames: Readonly<Record<ProblemCategory, string>> = {
  website: "Website",
  automation: "Automation",
  data: "Data",
  mobile: "Mobile",
  integration: "Integration",
  other: "Other",
};

export const typeNames: Readonly<Record<TicketType, string>> = {
  bug: "Bug",
  "new-feature": "New feature",
  change: "Change",
  task: "Task",
};

export const priorityNames: Readonly<Record<TicketPriority, string>> = {
  low: "Low",
  normal: "Normal",
  high: "High",
};

export function ticketLabel(ticketNumber: number): string {
  return `Ticket ${String(ticketNumber)}`;
}

export function headingNames(heading: TicketHeading | null): string[] {
  return heading
    ? [typeNames[heading.type], `${priorityNames[heading.priority]} priority`]
    : [];
}

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const day = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function formatReward(rewardUsd: number | null): string {
  return rewardUsd === null
    ? "Unpaid, for experience"
    : money.format(rewardUsd);
}

export function formatDate(timestamp: string): string {
  return `${day.format(new Date(timestamp))} UTC`;
}
