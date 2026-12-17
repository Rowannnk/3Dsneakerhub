"use client";
import type { Model3d } from "@/lib/model-3d";
import { DROPPED, useFormAction } from "@/lib/use-form-action";
import { make3d } from "../../actions";

export function Make3d({ listingId, model }: { listingId: string; model: Model3d }) {
  const { state: error, pending, form } = useFormAction(make3d, DROPPED);
  const failed = model.status === "failed";
  if (failed && !model.canRetry) return <p className="notice">A 3D preview couldn&apos;t be made from these photos. Your listing works fine without one.</p>;
  if (model.status !== "none" && !failed) return null;
  return (
    <form {...form} className="stack">
      <input type="hidden" name="id" value={listingId} />
      {error ? <p className="error" role="alert">{error}</p> : failed && <p className="error" role="alert">The 3D preview didn&apos;t work this time.</p>}
      <button className="button" disabled={pending}>{pending ? "Starting…" : failed ? "Try 3D again" : "Make a 3D preview"}</button>
    </form>
  );
}
