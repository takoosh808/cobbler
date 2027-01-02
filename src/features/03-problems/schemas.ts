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
import { httpsLink } from "../02-profiles/schemas";

export const problemCategories = Constants.public.Enums.problem_category;

export const ticketTypes = Constants.public.Enums.ticket_type;

export const ticketPriorities = Constants.public.Enums.ticket_priority;

export const problemLimits = {
  title: 120,
  description: 4000,
  doneWhen: 1000,
  expectedResult: 2000,
  stepsToReproduce: 2000,
  technology: 200,
  link: 500,
  minRewardUsd: 1,
  maxRewardUsd: 100_000,
} as const;

const blank = "Include at least one visible character.";

export const singleLine = (max: number) =>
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

const category = z.enum(problemCategories, "Select a category.");

const legacyFields = {
  title: singleLine(problemLimits.title),
  description: paragraph(problemLimits.description),
  doneWhen: paragraph(problemLimits.doneWhen),
  rewardUsd: reward,
  category,
};

export const legacyProblemInput = z.object(legacyFields);

const blankAsNone = (schema: z.ZodType<string, string>) =>
  z
    .string()
    .trim()
    .optional()
    .transform((value) => value || null)
    .pipe(schema.nullable());

const ticketFields = {
  ...legacyFields,
  rewardUsd: reward.nullable(),
  priority: z.enum(ticketPriorities, "Select a priority."),
  expectedResult: paragraph(problemLimits.expectedResult),
  technology: blankAsNone(singleLine(problemLimits.technology)),
  link: blankAsNone(httpsLink(problemLimits.link)),
};

const plainTypes = z.enum(ticketTypes).exclude(["bug"]);

export const problemInput = z.discriminatedUnion(
  "type",
  [
    z.object({
      ...ticketFields,
      type: z.literal("bug"),
      stepsToReproduce: paragraph(problemLimits.stepsToReproduce),
    }),
    z.object({ ...ticketFields, type: plainTypes }),
  ],
  "Select a type.",
);

export const problemIdInput = z.uuid();

export const seenAtInput = z.iso.datetime({ offset: true });

export const ownProblemsInput = z.object({ after: pageCursor });

export const browseInput = z.object({
  category: z
    .union([z.literal("").transform(() => undefined), category])
    .optional(),
  type: z
    .union([
      z.literal("").transform(() => undefined),
      z.enum(ticketTypes, "Select a type."),
    ])
    .optional(),
  after: pageCursor,
});
