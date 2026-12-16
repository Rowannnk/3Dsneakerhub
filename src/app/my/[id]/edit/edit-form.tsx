"use client";
import { useActionState, useState } from "react";
import { WearFields, wearJson, type Defect } from "@/app/sell/wear-fields";
import type { View } from "@/lib/catalog";
import { editListing } from "./actions";

type Props = { id: string; sizeUs: number; priceThb: number; description: string; defects: { view: View; note: string }[] };

export function EditForm({ id, sizeUs, priceThb, ...listing }: Props) {
  const [size, setSize] = useState(String(sizeUs));
  const [price, setPrice] = useState(String(priceThb));
  const [description, setDescription] = useState(listing.description);
  const [defects, setDefects] = useState<Defect[]>(listing.defects.map((d, key) => ({ key, view: d.view, note: d.note })));
  const [error, action, pending] = useActionState(editListing, null);
  return (
    <form action={action} className="sell-card edit-form">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="defects" value={wearJson(defects)} />
      <div className="fields">
        <label>US size<input name="size_us" type="number" step={0.5} min={1} max={20} required value={size} onChange={(e) => setSize(e.target.value)} /></label>
        <label>Price (฿)<input name="price_thb" type="number" step={1} min={10} max={900000} required value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      </div>
      <h2>Visible wear</h2>
      <WearFields defects={defects} onChange={setDefects} />
      <label>Anything else<textarea name="description" rows={4} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <p className="muted">The photos, the grade and anything the AI found stay as they are. To change those, list the pair again.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button" disabled={pending}>Save changes</button>
    </form>
  );
}
