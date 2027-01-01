import { z } from "zod";
import type { Trade } from "../../shared/trades";

export function directoryInput(trades: readonly Trade[]) {
  return z.object({
    trade: z
      .union([z.literal("").transform(() => undefined), z.enum(trades)])
      .optional(),
    after: z
      .union([z.literal("").transform(() => undefined), z.uuid()])
      .optional(),
  });
}
