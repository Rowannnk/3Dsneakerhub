"use client";
import "./sell.css";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShoeOutline } from "../shoe-outline";
import { BRANDS } from "@/lib/brands";
import { CONDITION_KEYS, CONDITIONS, VIEWS, formatPrice, type Condition, type ConditionReport, type View } from "@/lib/catalog";

const HINTS: Record<View, string> = { front: "Toe facing you", left: "Toe pointing left", back: "Heel facing you", right: "Toe pointing right" };
type Photo = { blob: Blob; url: string };
type Defect = { key: number; view: View; note: string };

// Vercel refuses uploads over 4.5 MB, so each of the four photos stays under 1 MB.
const MAX_PHOTO_BYTES = 1_000_000;

// Phone photos are far bigger than the page needs, so shrink them before upload.
async function shrink(file: File): Promise<Photo> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  let blob: Blob | null = null;
  for (const quality of [0.88, 0.75, 0.6, 0.4]) {
    blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= MAX_PHOTO_BYTES) break;
  }
  if (!blob) throw new Error("Could not process photo");
  return { blob, url: URL.createObjectURL(blob) };
}

export function SellForm() {
  const router = useRouter();
  const [photos, setPhotos] = useState<Partial<Record<View, Photo>>>({});
  const [defects, setDefects] = useState<Defect[]>([]);
  const [condition, setCondition] = useState<Condition | null>(null);
  const [report, setReport] = useState<ConditionReport | null>(null);
  const [disputed, setDisputed] = useState<number[]>([]);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState({ brand: "", model: "", size_us: "", price_thb: "" });
  const field = (name: keyof typeof fields) => ({ name, value: fields[name], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setFields((all) => ({ ...all, [name]: e.target.value })) });

  async function addPhoto(view: View, file?: File) {
    if (!file) return;
    try {
      const photo = await shrink(file);
      setPhotos((all) => ({ ...all, [view]: photo }));
      // A check only counts for the photos it saw.
      setReport(null);
      setDisputed([]);
      setError("");
    } catch {
      setError("That photo couldn't be opened. Try a JPG or PNG.");
    }
  }

  const ready = VIEWS.every((v) => photos[v]);
  const added = VIEWS.filter((v) => photos[v]).length;
  // Listings use the right photo as their cover.
  const cover = photos.right ?? VIEWS.map((v) => photos[v]).find(Boolean);
  const price = Number(fields.price_thb);

  function addPhotosTo(body: FormData) {
    for (const view of VIEWS) body.set(`photo_${view}`, photos[view]!.blob, `${view}.jpg`);
    return body;
  }

  async function check() {
    setChecking(true);
    setCheckError("");
    try {
      const response = await fetch("/api/condition-check", { method: "POST", body: addPhotosTo(new FormData()) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (result.problem) throw new Error(result.problem);
      setReport(result);
      setCondition(result.grade);
    } catch (e) {
      setCheckError(e instanceof Error && e.message ? e.message : "The check didn't work this time. Try again, or fill in the condition yourself.");
    }
    setChecking(false);
  }

  async function publish(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing = VIEWS.filter((v) => !photos[v]);
    if (missing.length) return setError(`Add the missing photos: ${missing.join(", ")}.`);
    const body = addPhotosTo(new FormData(event.currentTarget));
    body.set("disputed", JSON.stringify(disputed));
    body.set("defects", JSON.stringify(defects.filter((d) => d.note.trim()).map(({ view, note }) => ({ view, note }))));
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/listings", { method: "POST", body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      router.push(`/sneakers/${result.id}`);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "The listing couldn't be saved. Try again.");
      setSaving(false);
    }
  }

  const update = (key: number, change: Partial<Defect>) =>
    setDefects((all) => all.map((d) => (d.key === key ? { ...d, ...change } : d)));

  return (
    <form onSubmit={publish} className="sell">
      <h1 className="sell-title">Sell a pair</h1>
      <div className="sell-main">
        <section className="sell-card">
          <div className="sell-card-head">
            <h2>Four photos of the right shoe</h2>
            <span className="muted" aria-live="polite">{added} of 4 added</span>
          </div>
          <p className="muted">Hold the camera low, level with the shoe. Keep the whole shoe in frame on a plain background, and tuck the laces in. The 3D preview is made from these photos.</p>
          <div className="photo-slots">
            {VIEWS.map((view) => (
              <label key={view} className="slot" data-filled={photos[view] ? "" : undefined}>
                <span className="slot-frame">
                  {photos[view] ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element -- local preview of an unsaved file */}
                      <img src={photos[view].url} alt={`Your ${view} photo`} />
                      <span className="slot-pill">Replace</span>
                    </>
                  ) : (
                    <>
                      <ShoeOutline view={view} />
                      <span className="slot-pill">Add photo</span>
                    </>
                  )}
                </span>
                <span className="slot-name">{view}</span>
                <span className="muted">{HINTS[view]}</span>
                <input type="file" accept="image/*" disabled={checking || saving} aria-label={`${view} photo`} onChange={(e) => addPhoto(view, e.target.files?.[0])} />
              </label>
            ))}
          </div>
        </section>
        <section className="sell-card">
          <h2>The pair</h2>
          <div className="fields">
            <label>Brand<input {...field("brand")} required maxLength={40} list="brand-names" /></label>
            <datalist id="brand-names">{BRANDS.map((b) => <option key={b.name} value={b.name} />)}</datalist>
            <label>Model<input {...field("model")} required maxLength={80} /></label>
            <label>US size<input {...field("size_us")} type="number" step={0.5} min={1} max={20} required /></label>
            <label>Price (฿)<input {...field("price_thb")} type="number" min={10} max={900000} step={1} required /></label>
          </div>
        </section>
        <section className="sell-card">
          <h2>Condition</h2>
          {!report && (
            <div className="ai-box">
              <p className="muted">AI can look at your photos and suggest a grade and any wear. It takes up to a minute. Buyers see that the pair was checked.</p>
              <button type="button" className="button" onClick={check} disabled={!ready || checking}>{checking ? "Checking your photos…" : "Check my photos"}</button>
              {!ready && <p className="muted">Add all four photos first.</p>}
              {checkError && <p className="error" role="alert">{checkError}</p>}
            </div>
          )}
          <div className="choices">
            {CONDITION_KEYS.map((c) => (
              <label key={c}><input type="radio" name="condition" value={c} required checked={condition === c} onChange={() => setCondition(c)} /><span>{CONDITIONS[c]}</span></label>
            ))}
          </div>
          {report && condition !== report.grade && <p className="notice">The AI suggested {CONDITIONS[report.grade]}. Buyers will see both.</p>}
          {report && (
            <div className="found">
              <h3>Found by AI</h3>
              {report.wear.length ? (
                <ul className="wear findings">
                  {report.wear.map((w, i) => {
                    const wrong = disputed.includes(i);
                    return (
                      <li key={i}>
                        <span>{w.note} <span className="muted">({w.view} photo{wrong && ", buyers will see that you disagree"})</span></span>
                        <button type="button" className="link" onClick={() => setDisputed(wrong ? disputed.filter((x) => x !== i) : [...disputed, i])}>{wrong ? "Undo" : "This is wrong"}</button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p>No visible wear.</p>
              )}
            </div>
          )}
          <div className="wear-box">
            <h3>{report ? "Anything the AI missed" : "Visible wear"}</h3>
            <p className="muted">Point out creases, stains or damage, and which photo shows each one.</p>
            {defects.map((d) => (
              <div key={d.key} className="defect-row">
                <select aria-label="Photo" value={d.view} onChange={(e) => update(d.key, { view: e.target.value as View })}>
                  {VIEWS.map((v) => <option key={v}>{v}</option>)}
                </select>
                <input aria-label="What buyers should know" placeholder="Creasing across the toe" maxLength={200} value={d.note} onChange={(e) => update(d.key, { note: e.target.value })} />
                <button type="button" className="link" onClick={() => setDefects((all) => all.filter((x) => x.key !== d.key))}>Remove</button>
              </div>
            ))}
            {defects.length < 12 && (
              <button type="button" className="button light" onClick={() => setDefects((all) => [...all, { key: Date.now(), view: "front", note: "" }])}>Add wear</button>
            )}
          </div>
          <label>Anything else<textarea name="description" rows={4} maxLength={1000} /></label>
        </section>
      </div>
      <aside className="sell-side">
        <p className="muted">How buyers will see it</p>
        <div className="card sell-preview" aria-hidden="true">
          <span className="card-photo" data-empty={cover ? undefined : ""}>
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview of an unsaved file
              <img src={cover.url} alt="" />
            ) : (
              <ShoeOutline view="left" />
            )}
          </span>
          <span className="card-body">
            <span className="card-title">{`${fields.brand} ${fields.model}`.trim() || "Brand and model"}</span>
            <span className="muted">{fields.size_us ? `US ${Number(fields.size_us)}` : "US size"}, {condition ? CONDITIONS[condition].toLowerCase() : "condition"}</span>
            <span className="card-price">{price > 0 ? formatPrice(price) : "Price"}</span>
          </span>
        </div>
        <p className="muted">Once it&apos;s published, the shoe is cut out of its background for this card. Your photos stay as they are on the pair&apos;s page.</p>
        <p className="muted">Buyers who sign in can see your email address, so they can contact you.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={saving || checking}>{saving ? "Publishing…" : "Publish listing"}</button>
      </aside>
    </form>
  );
}
