import { z } from "zod";
import type { Page } from "./index";

export const pageSize = 20;

export const pageCursor = z
  .union([
    z.literal("").transform(() => undefined),
    z.string().regex(/^[1-9]\d{0,14}$/).transform(Number),
  ])
  .optional();

export function toPage<Row extends { readonly ordinal: number }, Item>(
  rows: readonly Row[],
  toItem: (row: Row) => Item,
): Page<Item> {
  const shown = rows.slice(0, pageSize);
  const last = shown.at(-1);
  return {
    items: shown.map(toItem),
    next: rows.length > pageSize && last ? String(last.ordinal) : null,
  };
}
