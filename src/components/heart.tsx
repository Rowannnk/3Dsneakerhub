"use client";
import { useOptimistic } from "react";
import { toggleSaved } from "@/app/actions";
import { Icon } from "./icons";

export function Heart({ id, title, saved }: { id: string; title: string; saved: boolean }) {
  const [shown, show] = useOptimistic(saved);
  return (
    <form className="heart" action={async (form) => { show(!saved); await toggleSaved(form); }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="save" value={saved ? "" : "yes"} />
      <button aria-pressed={shown} aria-label={`Save ${title}`}><Icon name="heart" /></button>
    </form>
  );
}
