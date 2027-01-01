export { tradeNames } from "../../shared/trades";

const descriptionLimit = 160;

export function metaDescription(text: string): string {
  const characters = Array.from(text.replace(/\s+/gu, " ").trim());
  return characters.length > descriptionLimit
    ? `${characters.slice(0, descriptionLimit - 1).join("")}…`
    : characters.join("");
}
