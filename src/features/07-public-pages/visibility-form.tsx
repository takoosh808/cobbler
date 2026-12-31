"use client";

import { Button, FormError } from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import { setVisibilityAction } from "./actions";

export function VisibilityForm({ isPublic }: { readonly isPublic: boolean }) {
  const { state, pending, form } = useFormAction(
    setVisibilityAction.bind(null, !isPublic),
    { status: "idle" },
  );
  return (
    <form {...form} className="form">
      <FormError
        message={
          state.status === "failed"
            ? "We could not change your page. Wait a moment, then try again."
            : undefined
        }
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
