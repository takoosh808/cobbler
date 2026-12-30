import { z } from "zod";
import { Constants } from "../../shared/database.types";
import { pageCursor } from "../../shared/page";
import {
  hasInvisible,
  hasInvisibleBeyondLayout,
  hasVisibleBase,
  hiddenCharacterRule,
  withoutJoiners,
} from "../02-profiles/characters";

export const problemCategories = Constants.public.Enums.problem_category;

export const problemLimits = {
  title: 120,
  description: 4000,
  doneWhen: 1000,
  minRewardUsd: 1,
  maxRewardUsd: 100_000,
} as const;

const blank = "Include at least one visible character.";

const singleLine = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine(
      (value) => !hasInvisible(withoutJoiners(value)),
      hiddenCharacterRule,
    )
    .refine((value) => hasVisibleBase(withoutJoiners(value)), blank);

export const paragraph = (max: number) =>
  z
    .string()
    .overwrite((value) => value.replace(/\r\n?/gu, "\n"))
    .trim()
    .min(1)
    .max(max)
    .refine(
      (value) => !hasInvisibleBeyondLayout(withoutJoiners(value)),
      hiddenCharacterRule,
    )
    .refine((value) => /[^\p{M}\s]/u.test(withoutJoiners(value)), blank);

const reward = z
  .union([
    z.number(),
    z.string().trim().regex(/^\d+$/).transform(Number),
  ], "Enter a whole number of dollars.")
  .pipe(
    z
      .int()
      .min(problemLimits.minRewardUsd)
      .max(problemLimits.maxRewardUsd),
  );

const category = z.enum(problemCategories, "Choose a category.");

export const problemInput = z.object({
  title: singleLine(problemLimits.title),
  description: paragraph(problemLimits.description),
  doneWhen: paragraph(problemLimits.doneWhen),
  rewardUsd: reward,
  category,
});

export const problemIdInput = z.uuid();

export const ownProblemsInput = z.object({ after: pageCursor });

export const browseInput = z.object({
  category: z
    .union([z.literal("").transform(() => undefined), category])
    .optional(),
  after: pageCursor,
});
