import { z } from "zod";
import { pageCursor } from "../../shared/page";
import { paragraph } from "../03-problems/schemas";

export const applicationLimits = { message: 1000 } as const;

export const applicationInput = z.object({
  message: paragraph(applicationLimits.message),
  termsVersion: z
    .union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
    .pipe(z.int().min(1).max(2_147_483_647)),
});

export const applicationPageInput = z.object({ after: pageCursor });
