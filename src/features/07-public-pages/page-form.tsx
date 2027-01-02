"use client";

import {
  Button,
  Card,
  FormError,
  FormStatus,
  SelectField,
  TextAreaField,
  TextField,
  type SelectOption,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { hiddenCharacterRule } from "../02-profiles/characters";
import { savePageAction } from "./actions";
import type { OwnPage, PageField, SavePageError } from "./owning";
import type { pageLimits } from "./schemas";

const formMessages: Readonly<Record<SavePageError["code"], string>> = {
  "invalid-input": "Correct the marked fields.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  forbidden: "You cannot save this page.",
  unavailable: "Your page may not have been saved. Check before you send it again.",
};

type TextPageField = Exclude<PageField, "trade" | "startPriceUsd">;

export function PageForm({
  role,
  page,
  trades,
  limits,
  defaultTrade,
}: {
  readonly role: "business" | "developer";
  readonly page: OwnPage | null;
  readonly trades: readonly SelectOption[];
  readonly limits: typeof pageLimits;
  readonly defaultTrade?: string | undefined;
}) {
  const { state, posted, pending, form } = useFormAction(savePageAction,
    { status: "idle" },
    { status: "failed", error: { code: "unavailable" } },
  );
  const error = state.status === "failed" ? state.error : undefined;
  const typed = state.status === "idle" ? undefined : state.typed;
  const replayed = posted.status === "idle" ? undefined : posted.typed;
  const failed = (field: PageField) =>
    error?.code === "invalid-input" && error.fields[field] !== undefined;
  const vendor = page?.kind === "business" ? page : undefined;
  const developer = page?.kind === "developer" ? page : undefined;
  const text = (
    name: TextPageField,
    label: string,
    hint: string,
    value: string | undefined,
  ) => (
    <TextAreaField
      name={name}
      label={label}
      hint={`${hint} Use ${String(limits[name])} characters or less.`}
      defaultValue={typed?.[name] ?? value}
      maxLength={limits[name]}
      errors={
        failed(name)
          ? [
              `Write ${String(limits[name])} visible characters or less. ${hiddenCharacterRule}`,
            ]
          : undefined
      }
      required
    />
  );

  return (
    <Card title="My public page" titleAs="h1">
      <FormError message={error && formMessages[error.code]} signedOut={error?.code === "unauthenticated"} />
      <form {...form} className="form">
        <SelectField
          key={replayed?.["trade"]}
          name="trade"
          label="Trade"
          options={trades}
          placeholder="Select a trade"
          defaultValue={typed?.["trade"] ?? page?.trade ?? defaultTrade ?? ""}
          errors={failed("trade") ? ["Select a trade."] : undefined}
          required
        />
        {role === "business" ? (
          <>
            {text("story", "Story", "Tell who you are. The start of the first line shows on your card in the list.", vendor?.story)}
            {text("goods", "Goods", "Tell what you sell or do.", vendor?.goods)}
            {text(
              "address",
              "Address",
              "Where people find you. Anyone can read it when the page is on.",
              vendor?.address,
            )}
            {text(
              "openingHours",
              "Opening hours",
              "Tell when you are open.",
              vendor?.openingHours,
            )}
          </>
        ) : (
          <>
            {text("about", "About", "Tell what work you do. The start of the first line shows on your card in the list.", developer?.about)}
            <TextField
              name="startPriceUsd"
              label="Start price in US dollars"
              hint="Your lowest price for a job."
              type="number"
              inputMode="numeric"
              min={limits.minStartPriceUsd}
              max={limits.maxStartPriceUsd}
              step={1}
              defaultValue={typed?.["startPriceUsd"] ?? developer?.startPriceUsd}
              errors={
                failed("startPriceUsd")
                  ? [
                      `Enter a whole number of dollars from ${String(limits.minStartPriceUsd)} to ${String(limits.maxStartPriceUsd)}.`,
                    ]
                  : undefined
              }
              required
            />
          </>
        )}
        <FormStatus
          message={
            state.status === "saved" && !pending
              ? "We saved your page."
              : undefined
          }
        />
        <Button type="submit" pending={pending}>
          Save page
        </Button>
      </form>
    </Card>
  );
}
