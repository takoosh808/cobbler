"use client";

import { Button, FormError } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { confirmEmailLinkAction } from "./email-actions";

const formMessages = {
  "rate-limited": "Too many attempts. Wait a few minutes, then try again.",
  unavailable: "We could not do a check of this link. Wait a moment, then try again.",
} as const;

export function ConfirmLinkForm({
  tokenHash,
  type,
  label,
}: {
  readonly tokenHash: string;
  readonly type: string;
  readonly label: string;
}) {
  const { state, pending, form } = useFormAction(confirmEmailLinkAction,
    { status: "idle" },
    { status: "failed", error: "unavailable" },
  );
  return (
    <form {...form} className="form">
      <FormError
        message={
          state.status === "failed" ? formMessages[state.error] : undefined
        }
      />
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <Button type="submit" pending={pending}>
        {label}
      </Button>
    </form>
  );
}
