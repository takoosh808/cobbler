import { z } from "zod";
import { pageCursor } from "../../shared/page";
import { httpsLink } from "../02-profiles/schemas";
import { paragraph } from "../03-problems/schemas";

export const deliveryLimits = {
  link: 500,
  notes: 2000,
  changeNote: 1000,
} as const;

const round = z.union([
  z.number(),
  z.string().regex(/^\d+$/).transform(Number),
]);

const revision = round.pipe(z.int().min(1).max(2_147_483_647));

export const submissionInput = z.object({
  revision: round.pipe(z.int().min(0).max(2_147_483_647)),
  link: httpsLink(deliveryLimits.link),
  notes: paragraph(deliveryLimits.notes),
});

export const changesInput = z.object({
  revision,
  note: paragraph(deliveryLimits.changeNote),
});

export const acceptInput = z.object({ revision });

export const jobIdInput = z.uuid();

export const jobPageInput = z.object({ after: pageCursor });
