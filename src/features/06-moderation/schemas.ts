import { z } from "zod";
import { Constants } from "../../shared/database.types";
import { paragraph } from "../03-problems/schemas";

export const reportReasons = Constants.public.Enums.report_reason;

export const reportLimits = { details: 1000 } as const;

export const reportTargetInput = z.object({
  kind: z.enum(["problem", "account", "image"]),
  id: z.uuid(),
});

export const reportInput = z.object({
  reason: z.enum(reportReasons, "Select a reason."),
  details: paragraph(reportLimits.details),
});
