"use client";
import { useActionState, useState } from "react";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { reportProblem } from "./actions";

// Next refuses form actions over 1 MB.
const MAX_PHOTO_BYTES = 800_000;

export function ReportForm({ orderId }: { orderId: string }) {
  const [reason, setReason] = useState("");
  const [error, submit, pending] = useActionState(async (_: string | null, form: FormData) => {
    const photo = form.get("photo") as File;
    try {
      if (photo.size) form.set("photo", await shrinkPhoto(photo, MAX_PHOTO_BYTES), "problem.jpg");
      else form.delete("photo");
    } catch {
      return "That photo couldn't be read. Try another one.";
    }
    return reportProblem(form);
  }, null);
  return (
    <details className="report">
      <summary>Something wrong with this pair?</summary>
      <form action={submit} className="stack">
        <input type="hidden" name="id" value={orderId} />
        <label>What&apos;s wrong<textarea name="reason" rows={3} required maxLength={600} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="The heel is torn, and the photos don't show it" /></label>
        <label>Photo, if you have one<input type="file" name="photo" accept="image/*" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button light" disabled={pending}>{pending ? "Sending…" : "Tell the seller"}</button>
      </form>
    </details>
  );
}
