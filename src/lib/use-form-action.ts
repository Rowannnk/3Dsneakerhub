"use client";
import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState } from "react";

/** Runs a form's server action and keeps what people typed, both when the answer is no and when the connection drops. */
export function useFormAction<S>(action: (state: S | null, form: FormData) => Promise<S | null>, dropped: S) {
  const [state, run, pending] = useActionState<S | null, FormData>(async (previous, form) => {
    try {
      return await action(previous, form);
    } catch (error) {
      // Next redirects by throwing.
      unstable_rethrow(error);
      console.error(error);
      return dropped;
    }
  }, null);
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (event.defaultPrevented) return;
    // React empties a form after its action. Starting the action here leaves the fields alone.
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => run(form));
  }
  return { state, pending, form: { action: run, onSubmit } };
}

export const DROPPED = "That didn't go through. Check your connection, then try again. What you typed is still here.";
