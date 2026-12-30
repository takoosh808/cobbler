"use client";

import { useActionState } from "react";
import { Button, FormError } from "../../shared/ui";
import { signOutAction } from "./actions";

export function SignOutButton() {
  const [state, action, pending] = useActionState(signOutAction, {
    status: "idle",
  });
  return (
    <form action={action}>
      <Button type="submit" variant="secondary" pending={pending}>
        Sign out
      </Button>
      <FormError
        message={
          state.status === "failed"
            ? "We could not sign you out. Try again."
            : undefined
        }
      />
    </form>
  );
}
