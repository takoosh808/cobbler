"use client";

import { startTransition, useActionState, type SyntheticEvent } from "react";

export function useFormAction<State>(
  action: (previous: State, formData: FormData) => Promise<State>,
  initial: Awaited<State>,
) {
  const [state, dispatch, pending] = useActionState(action, initial);
  function onSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => {
      dispatch(formData);
    });
  }
  return { state, pending, form: { action: dispatch, onSubmit } };
}
