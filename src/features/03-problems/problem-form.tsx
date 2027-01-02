"use client";

import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import {
  Button,
  Card,
  CheckboxField,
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
  forbidden: "Only vendor accounts can post problems.",
  "not-found": "We could not find that problem in your problems.",
  "problem-closed": "This problem is closed. You cannot edit it.",
  "problem-changed":
    "This job changed after you opened this page. Your changes are not saved. Reload the page, then make your changes again.",
  "not-professor":
    "Only an approved professor can post a job with no pay.",
  "rate-limited":
    "You posted the maximum number of problems for 24 hours. Try again later.",
  "terms-locked":
    "A developer applied, so you cannot change the reward, \"Expected result\" or \"Done when\". Restore them, then save.",
  unavailable: "The problem may not have been saved. Check before you send it again.",
};

const sendMessages: Readonly<
  Partial<Record<SaveError["code"] | UpdateProblemError["code"], string>>
> = {
  forbidden: "Only vendor accounts can send jobs.",
  "not-found":
    "That developer page is not on now, so you cannot send a job to it.",
  "rate-limited":
    "You reached the limit for 24 hours. You can send 10 jobs, 3 of them to one developer, and post 30 problems and jobs in total. Try again later.",
  unavailable: "The job may not have been sent. Check before you send it again.",
};

export type SendProblem = (
  previous: ProblemFormState,
  formData: FormData,
) => Promise<ProblemFormState>;

export interface ProblemFormValues {
  readonly title: string;
  readonly description: string;
  readonly doneWhen: string;
  readonly rewardUsd: number | null;
  readonly category: string;
  readonly ticket: {
    readonly type: string;
    readonly priority: string;
    readonly expectedResult: string;
    readonly stepsToReproduce?: string;
    readonly technology: string | null;
    readonly link: string | null;
  } | null;
}

export function ProblemForm<Path extends string>({
  heading,
  submitLabel,
  editing,
  values,
  termsLocked = false,
  categories,
  types,
  priorities,
  canBeUnpaid = false,
  limits,
  backHref,
  backLabel,
  send,
}: {
  readonly heading: string;
  readonly submitLabel: string;
  readonly editing?: { readonly problemId: string; readonly seenAt: string };
  readonly values?: ProblemFormValues;
  readonly termsLocked?: boolean;
  readonly categories: readonly SelectOption[];
  readonly types: readonly SelectOption[];
  readonly priorities: readonly SelectOption[];
  readonly canBeUnpaid?: boolean;
  readonly limits: typeof problemLimits;
  readonly backHref: Route<Path>;
  readonly backLabel: string;
  readonly send?: SendProblem | undefined;
}) {
  const { state, posted, pending, form } = useFormAction(
    send ?? saveProblemAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const error = state.status === "failed" ? state.error : undefined;
  const ticketForm = values === undefined || values.ticket !== null;
  const ticket = values?.ticket;
  const typed = state.status === "failed" ? state.typed : undefined;
  const [seenAt] = useState(typed?.["seenAt"] ?? editing?.seenAt);
  const replayed = posted.status === "failed" ? posted.typed : undefined;
  const locked = termsLocked ? undefined : typed;
  const [chosenType, setType] = useState<string>();
  const type = chosenType ?? typed?.["type"] ?? ticket?.type ?? "";
  const unpaid = locked
    ? locked["unpaid"] !== undefined
    : values?.rewardUsd === null;
  const unpaidChoice = canBeUnpaid && ticketForm && !termsLocked;
  const fieldMessages: Readonly<Record<ProblemField, string>> = {
    title: `Enter a title of ${String(limits.title)} visible characters or less, on one line. ${hiddenCharacterRule}`,
    type: "Select a type.",
    priority: "Select a priority.",
    expectedResult: `Tell what must happen. Use ${String(limits.expectedResult)} visible characters or less. ${hiddenCharacterRule}`,
    stepsToReproduce: `Tell the steps that show the bug. Use ${String(limits.stepsToReproduce)} visible characters or less. ${hiddenCharacterRule}`,
    technology: `Use ${String(limits.technology)} visible characters or less, on one line. ${hiddenCharacterRule}`,
    link: `Enter one link that starts with https://. Use ${String(limits.link)} characters or less.`,
    description: `Describe the problem. Use ${String(limits.description)} visible characters or less. ${hiddenCharacterRule}`,
    doneWhen: `Tell when the work is done. Use ${String(limits.doneWhen)} visible characters or less. ${hiddenCharacterRule}`,
    rewardUsd: `Enter a whole number of dollars from ${String(limits.minRewardUsd)} to ${String(limits.maxRewardUsd)}.`,
    category: "Select a category.",
  };
  const termsHint = termsLocked
    ? "Locked, because a developer applied."
    : send
      ? "You cannot change this after you send the job."
      : "This locks when a developer applies.";
  const errorsFor = (field: ProblemField) =>
    error?.code === "invalid-input" && error.fields[field]
      ? [fieldMessages[field]]
      : undefined;

  return (
    <Card title={heading} titleAs="h1">
      <FormError
        message={
          error && ((send && sendMessages[error.code]) ?? formMessages[error.code])
        }
        signedOut={error?.code === "unauthenticated"}
      />
      <form {...form} className="form">
        {editing ? (
          <>
            <input type="hidden" name="problemId" value={editing.problemId} />
            <input type="hidden" name="seenAt" value={seenAt} />
          </>
        ) : null}
        <TextField
          name="title"
          label="Title"
          defaultValue={typed?.["title"] ?? values?.title}
          maxLength={limits.title}
          errors={errorsFor("title")}
          required
        />
        {ticketForm ? (
          <>
            <SelectField
              key={replayed?.["type"]}
              name="type"
              label="Type"
              options={types}
              placeholder="Select a type"
              defaultValue={typed?.["type"] ?? ticket?.type}
              onChange={(event) => {
                setType(event.target.value);
              }}
              errors={errorsFor("type")}
              required
            />
            <SelectField
              key={replayed?.["priority"]}
              name="priority"
              label="Priority"
              options={priorities}
              placeholder="Select a priority"
              defaultValue={typed?.["priority"] ?? ticket?.priority}
              errors={errorsFor("priority")}
              required
            />
          </>
        ) : null}
        <TextAreaField
          name="description"
          label={ticketForm ? "Current result" : "Description"}
          hint={
            ticketForm
              ? "Tell what happens now and what a developer must know."
              : "Tell what is wrong and what a developer must know."
          }
          defaultValue={typed?.["description"] ?? values?.description}
          maxLength={limits.description}
          errors={errorsFor("description")}
          required
        />
        {ticketForm ? (
          <div className="when-bug">
            <TextAreaField
              name="stepsToReproduce"
              label="Steps to reproduce"
              hint="Tell the steps that show the bug."
              defaultValue={typed?.["stepsToReproduce"] ?? ticket?.stepsToReproduce}
              maxLength={limits.stepsToReproduce}
              errors={errorsFor("stepsToReproduce")}
              required={type === "bug"}
            />
          </div>
        ) : null}
        {ticketForm ? (
          <TextAreaField
            name="expectedResult"
            label="Expected result"
            hint={`Tell what must happen instead. ${termsHint}`}
            readOnly={termsLocked}
            defaultValue={locked?.["expectedResult"] ?? ticket?.expectedResult}
            maxLength={limits.expectedResult}
            errors={errorsFor("expectedResult")}
            required
          />
        ) : null}
        <TextAreaField
          name="doneWhen"
          label="Done when"
          hint={`Tell how you will know that the problem is solved. ${termsHint}`}
          readOnly={termsLocked}
          defaultValue={locked?.["doneWhen"] ?? values?.doneWhen}
          maxLength={limits.doneWhen}
          errors={errorsFor("doneWhen")}
          required
        />
        {ticketForm ? (
          <>
            <TextField
              name="technology"
              label="Technology used (optional)"
              defaultValue={typed?.["technology"] ?? ticket?.technology ?? ""}
              maxLength={limits.technology}
              errors={errorsFor("technology")}
            />
            <TextField
              name="link"
              label="Link (optional)"
              hint="One link that starts with https://"
              type="url"
              defaultValue={typed?.["link"] ?? ticket?.link ?? ""}
              maxLength={limits.link}
              errors={errorsFor("link")}
            />
          </>
        ) : null}
        {unpaidChoice ? (
          <CheckboxField
            name="unpaid"
            label="No pay: unpaid, for experience"
            defaultChecked={unpaid}
          />
        ) : null}
        {unpaid && termsLocked ? (
          <>
            <input type="hidden" name="unpaid" value="on" />
            <p>Unpaid, for experience. Locked, because a developer applied.</p>
          </>
        ) : (
          <div className="when-paid">
            <TextField
              name="rewardUsd"
              label="Reward in US dollars"
              hint={termsHint}
              readOnly={termsLocked}
              type="number"
              inputMode="numeric"
              min={unpaidChoice ? undefined : limits.minRewardUsd}
              max={unpaidChoice ? undefined : limits.maxRewardUsd}
              step={unpaidChoice ? "any" : 1}
              defaultValue={locked?.["rewardUsd"] ?? values?.rewardUsd ?? undefined}
              errors={errorsFor("rewardUsd")}
              required={!unpaidChoice}
            />
          </div>
        )}
        <SelectField
          key={replayed?.["category"]}
          name="category"
          label="Category"
          options={categories}
          placeholder="Select a category"
          defaultValue={typed?.["category"] ?? values?.category}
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
