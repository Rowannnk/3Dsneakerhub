"use client";
import { VIEWS, type View } from "@/lib/catalog";

export type Defect = { key: number; view: View; note: string };

/** The wear a seller points out, each tied to the photo that shows it. */
export function WearFields({ defects, onChange }: { defects: Defect[]; onChange: (defects: Defect[]) => void }) {
  const update = (key: number, change: Partial<Defect>) => onChange(defects.map((d) => (d.key === key ? { ...d, ...change } : d)));
  return (
    <>
      {defects.map((d) => (
        <div key={d.key} className="defect-row">
          <select aria-label="Photo" value={d.view} onChange={(e) => update(d.key, { view: e.target.value as View })}>
            {VIEWS.map((v) => <option key={v}>{v}</option>)}
          </select>
          <input aria-label="What buyers should know" placeholder="Creasing across the toe" maxLength={200} value={d.note} onChange={(e) => update(d.key, { note: e.target.value })} />
          <button type="button" className="link" onClick={() => onChange(defects.filter((x) => x.key !== d.key))}>Remove</button>
        </div>
      ))}
      {defects.length < 12 && (
        <button type="button" className="button light" onClick={() => onChange([...defects, { key: Date.now(), view: "front", note: "" }])}>Add wear</button>
      )}
    </>
  );
}

export const wearJson = (defects: Defect[]) => JSON.stringify(defects.filter((d) => d.note.trim()).map(({ view, note }) => ({ view, note })));
