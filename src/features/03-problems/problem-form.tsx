"use client";

import type { Route } from "next";
import Link from "next/link";
import {
  Button,
  Card,
  FormError,
  SelectField,
  TextAreaField,
  TextField,
  type SelectOption,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { hiddenCharacterRule } from "../02-profiles/characters";
import { saveProblemAction, type ProblemFormState } from "./actions";
import type { ProblemField, UpdateProblemError } from "./problems";
import type { problemLimits } from "./schemas";

type SaveError = Extract<ProblemFormState, { status: "failed" }>["error"];

const formMessages: Readonly<
  Record<SaveError["code"] | UpdateProblemError["code"], string>
> = {
  "invalid-input": "Correct the marked fields.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "Only business accounts can post problems.",
  "not-found": "We could not find that problem in your problems.",
  "problem-closed": "This problem is closed. You cannot edit it.",
  "rate-limited":
    "You posted the maximum number of problems for 24 hours. Try again later.",
  "terms-locked":
    "A developer applied, so you cannot change the reward or \"Done when\". Restore them, then save.",
  unavailable: "We could not save the problem. Wait a moment, then try again.",
};

export interface ProblemFormValues {
  readonly title: string;
  readonly description: string;
  readonly doneWhen: string;
  readonly rewardUsd: number;
  readonly category: string;
}

export function ProblemForm<Path extends string>({
  heading,
  submitLabel,
  problemId,
  values,
  termsLocked = false,
  categories,
  limits,
  backHref,
  backLabel,
}: {
  readonly heading: string;
  readonly submitLabel: string;
  readonly problemId: string | null;
  readonly values?: ProblemFormValues;
  readonly termsLocked?: boolean;
  readonly categories: readonly SelectOption[];
  readonly limits: typeof problemLimits;
  readonly backHref: Route<Path>;
  readonly backLabel: string;
}) {
  const { state, pending, form } = useFormAction(
    saveProblemAction.bind(null, problemId),
    { status: "idle" },
  );
  const error = state.status === "failed" ? state.error : undefined;
  const fieldMessages: Readonly<Record<ProblemField, string>> = {
    title: `Enter a title of ${String(limits.title)} visible characters or less, on one line. ${hiddenCharacterRule}`,
    description: `Describe the problem. Use ${String(limits.description)} visible characters or less. ${hiddenCharacterRule}`,
    doneWhen: `Tell when the work is done. Use ${String(limits.doneWhen)} visible characters or less. ${hiddenCharacterRule}`,
    rewardUsd: `Enter a whole number of dollars from ${String(limits.minRewardUsd)} to ${String(limits.maxRewardUsd)}.`,
    category: "Select a category.",
  };
  const termsHint = termsLocked
    ? "Locked, because a developer applied."
    : "This locks when a developer applies.";
  const errorsFor = (field: ProblemField) =>
    error?.code === "invalid-input" && error.fields[field]
      ? [fieldMessages[field]]
      : undefined;

  return (
    <Card title={heading} titleAs="h1">
      <FormError message={error && formMessages[error.code]} />
      <form {...form} className="form">
        <TextField
          name="title"
          label="Title"
          defaultValue={values?.title}
          maxLength={limits.title}
          errors={errorsFor("title")}
          required
        />
        <TextAreaField
          name="description"
          label="Description"
          hint="Tell what is wrong and what a developer must know."
          defaultValue={values?.description}
          maxLength={limits.description}
          errors={errorsFor("description")}
          required
        />
        <TextAreaField
          name="doneWhen"
          label="Done when"
          hint={`Tell how you will know that the problem is solved. ${termsHint}`}
          readOnly={termsLocked}
          defaultValue={values?.doneWhen}
          maxLength={limits.doneWhen}
          errors={errorsFor("doneWhen")}
          required
        />
        <TextField
          name="rewardUsd"
          label="Reward in US dollars"
          hint={termsHint}
          readOnly={termsLocked}
          type="number"
          inputMode="numeric"
          min={limits.minRewardUsd}
          max={limits.maxRewardUsd}
          step={1}
          defaultValue={values?.rewardUsd}
          errors={errorsFor("rewardUsd")}
          required
        />
        <SelectField
          name="category"
          label="Category"
          options={categories}
          placeholder="Select a category"
          defaultValue={values?.category}
          errors={errorsFor("category")}
          required
        />
        <Button type="submit" pending={pending}>
          {submitLabel}
        </Button>
      </form>
      <p>
        <Link className="text-link" href={backHref}>
          {backLabel}
        </Link>
      </p>
    </Card>
  );
}
