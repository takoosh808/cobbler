import type { Trade } from "./schemas";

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

const descriptionLimit = 160;

export function metaDescription(text: string): string {
  const characters = Array.from(text.replace(/\s+/gu, " ").trim());
  return characters.length > descriptionLimit
    ? `${characters.slice(0, descriptionLimit - 1).join("")}…`
    : characters.join("");
}
