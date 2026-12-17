"use client";
import { unstable_rethrow } from "next/navigation";
import { useOptimistic } from "react";
import { toggleSaved } from "@/app/actions";
import { Icon } from "./icons";

export function Heart({ id, title, saved }: { id: string; title: string; saved: boolean }) {
  const [shown, show] = useOptimistic(saved);
  async function toggle(form: FormData) {
    show(!saved);
    try {
      await toggleSaved(form);
    } catch (error) {
      // Next redirects by throwing. After anything else, the heart goes back to how it was.
      unstable_rethrow(error);
      console.error(error);
    }
  }
  return (
    <form className="heart" action={toggle}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="save" value={saved ? "" : "yes"} />
      <button aria-pressed={shown} aria-label={`Save ${title}`}><Icon name="heart" /></button>
    </form>
  );
}
