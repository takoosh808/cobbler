import { z } from "zod";
import { Constants, type Database } from "../../shared/database.types";
import { developerTrades, vendorTrades } from "../../shared/trades";
import { paragraph } from "../03-problems/schemas";

export type Trade = Database["public"]["Enums"]["trade"];

export const tradeInput = z.enum(Constants.public.Enums.trade);

export const pageLimits = {
  story: 2000,
  goods: 1000,
  address: 200,
  openingHours: 500,
  about: 2000,
  minStartPriceUsd: 1,
  maxStartPriceUsd: 100_000,
} as const;

const startPrice = z
  .string()
  .trim()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(
    z
      .int()
      .min(pageLimits.minStartPriceUsd)
      .max(pageLimits.maxStartPriceUsd),
  );

export const vendorPageInput = z.object({
  trade: z.enum(vendorTrades),
  story: paragraph(pageLimits.story),
  goods: paragraph(pageLimits.goods),
  address: paragraph(pageLimits.address),
  openingHours: paragraph(pageLimits.openingHours),
});

export const developerPageInput = z.object({
  trade: z.enum(developerTrades),
  about: paragraph(pageLimits.about),
  startPriceUsd: startPrice,
});

export const publicIdInput = z.uuid();

export const jobCursorInput = z
  .union([z.literal("").transform(() => undefined), z.uuid()])
  .optional();
