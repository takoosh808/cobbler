import type { ProblemCategory } from "./problems";

export const categoryNames: Readonly<Record<ProblemCategory, string>> = {
  website: "Website",
  automation: "Automation",
  data: "Data",
  mobile: "Mobile",
  integration: "Integration",
  other: "Other",
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const day = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function formatReward(rewardUsd: number): string {
  return money.format(rewardUsd);
}

export function formatDate(timestamp: string): string {
  return day.format(new Date(timestamp));
}
