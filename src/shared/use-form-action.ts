"use client";

import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
} from "next/navigation";
import { startTransition, useActionState, type SyntheticEvent } from "react";

export function useFormAction<State extends object>(
  action: (previous: State, formData: FormData) => Promise<State>,
  initial: Awaited<State>,
  unreachable: Awaited<State>,
) {
  const [posted, post, posting] = useActionState(action, initial);
  const [sent, send, sending] = useActionState(
    async (previous: Awaited<State> | null, formData: FormData) => {
      const last = previous ?? posted;
      try {
        return await action(last, formData);
      } catch (error) {
        unstable_rethrow(error);
        if (unstable_isUnrecognizedActionError(error)) {
          throw error;
        }
        return {
          ...unreachable,
          ...("typed" in last && { typed: last.typed }),
        };
      }
    },
    null,
  );
  function onSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => {
      send(formData);
    });
  }
  return {
    state: sent ?? posted,
    posted,
    pending: posting || sending,
    form: { action: post, onSubmit },
  };
}
