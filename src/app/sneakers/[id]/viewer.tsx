"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import type { View } from "@/lib/catalog";
import type { Model3d } from "@/lib/model-3d";

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- how React types custom elements
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string; alt?: string; "camera-controls"?: boolean; "auto-rotate"?: boolean; "shadow-intensity"?: string; "touch-action"?: string;
      };
    }
  }
}

type Props = { listingId: string; title: string; photos: { view: View; file: string }[]; initialModel: Model3d };

export function Viewer({ listingId, title, photos, initialModel }: Props) {
  const [polled, setPolled] = useState<Model3d | null>(null);
  const model = polled ?? initialModel;
  const [selected, setSelected] = useState<View | "3d">(photos[0].view);

  useEffect(() => {
    if (model.status !== "processing") return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/listings/${listingId}/model`).catch(() => null);
      if (!response?.ok) return;
      const next: Model3d = await response.json();
      if (next.status === "ready") {
        setPolled(next);
        setSelected("3d");
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [model.status, listingId]);

  useEffect(() => {
    if (selected === "3d") void import("@google/model-viewer");
  }, [selected]);

  const photo = photos.find((p) => p.view === selected);
  return (
    <div className="viewer">
      <div className="stage">
        {photo ? (
          <Image src={`/files/${photo.file}`} alt={`${title}, ${photo.view}`} width={1200} height={900} priority />
        ) : (
          <model-viewer src={model.url!} alt={`3D preview of ${title}`} camera-controls auto-rotate shadow-intensity="1" touch-action="pan-y" />
        )}
      </div>
      <div className="thumbs">
        {photos.map((p) => (
          <button key={p.view} aria-pressed={selected === p.view} onClick={() => setSelected(p.view)}>
            <Image src={`/files/${p.file}`} alt={`Show ${p.view} photo`} width={160} height={120} />
          </button>
        ))}
        {model.status === "ready" && <button className="thumb-3d" aria-pressed={selected === "3d"} onClick={() => setSelected("3d")}>3D</button>}
      </div>
      {model.status === "processing" && <p role="status">Making the 3D preview…</p>}
      {selected === "3d" && (
        <p className="notice">
          {model.isSample ? "Sample 3D shoe, not this pair. " : "AI-generated preview. "}Use the photos to judge condition.
        </p>
      )}
    </div>
  );
}
