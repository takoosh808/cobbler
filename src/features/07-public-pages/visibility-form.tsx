"use client";

import { Button, FormError } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { setVisibilityAction } from "./actions";

export function VisibilityForm({ isPublic }: { readonly isPublic: boolean }) {
  const { state, pending, form } = useFormAction(setVisibilityAction,
    { status: "idle" },
    { status: "failed" },
  );
  return (
    <form {...form} className="form">
      <input type="hidden" name="isPublic" value={String(!isPublic)} />
      <FormError
        message={
          state.status === "failed"
            ? state.signedOut
              ? "You are signed out. Sign in, then try again."
              : "Your page may not have changed. Check before you try again."
            : undefined
        }
        signedOut={state.status === "failed" && state.signedOut === true}
      />
      <Button
        type="submit"
        pending={pending}
        variant={isPublic ? "secondary" : "primary"}
      >
        {isPublic ? "Turn off public page" : "Turn on public page"}
      </Button>
    </form>
  );
}
