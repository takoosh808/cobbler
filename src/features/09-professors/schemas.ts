import { z } from "zod";
import { paragraph } from "../03-problems/schemas";

export const professorLimits = { details: 500 } as const;

export const professorInput = z.object({
  details: paragraph(professorLimits.details),
});
