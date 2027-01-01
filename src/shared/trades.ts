import type { Database } from "./database.types";

type Role = Database["public"]["Enums"]["account_role"];

export type Trade = Database["public"]["Enums"]["trade"];

export const vendorTrades = [
  "food",
  "shop",
  "beauty",
  "repair",
  "home-services",
  "health",
  "education",
  "events",
  "other",
] as const satisfies readonly Trade[];

export const developerTrades = [
  "websites",
  "automation",
  "data",
  "mobile-apps",
  "integrations",
  "design",
  "other",
] as const satisfies readonly Trade[];

export const tradesByRole: Readonly<Record<Role, readonly Trade[]>> = {
  business: vendorTrades,
  developer: developerTrades,
};

export const tradeNames: Readonly<Record<Trade, string>> = {
  food: "Food and drink",
  shop: "Shop",
  beauty: "Beauty and personal care",
  repair: "Repair",
  "home-services": "Home services",
  health: "Health",
  education: "Education",
  events: "Events",
  websites: "Websites",
  automation: "Automation",
  data: "Data",
  "mobile-apps": "Mobile apps",
  integrations: "Integrations",
  design: "Design",
  other: "Other",
};

