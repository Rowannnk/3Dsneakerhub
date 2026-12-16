"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { View } from "@/lib/catalog";
import type { Model3d } from "@/lib/model-3d";

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- how React types custom elements
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string; alt?: string; "camera-controls"?: boolean; "auto-rotate"?: boolean; "shadow-intensity"?: string; "touch-action"?: string; ar?: boolean; "ar-scale"?: string; scale?: string;
      };
    }
  }
}

// Generated models are always 1 metre long, so AR needs the real length. This is men's US sizing, plus the sole's overhang.
const shoeLength = (sizeUs: number) => ((sizeUs + 22) / 3) * 0.0254 + 0.03;

type Props = { listingId: string; title: string; sizeUs: number; photos: { view: View; file: string }[]; model: Model3d };

export function Viewer({ listingId, title, sizeUs, photos, model }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<View | "3d">(photos[0].view);

  useEffect(() => {
    if (model.status !== "processing") return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function check() {
      const response = await fetch(`/api/listings/${listingId}/model`).catch(() => null);
      const next: Model3d | null = response?.ok ? await response.json() : null;
      if (stopped) return;
      if (next && next.status !== "processing") {
        if (next.status === "ready") setSelected("3d");
        router.refresh();
      }
      timer = setTimeout(check, 4000);
    }
    timer = setTimeout(check, 4000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [model.status, listingId, router]);

  useEffect(() => {
    if (selected === "3d") void import("@google/model-viewer");
  }, [selected]);

  // The sample shoe already has a real size.
  const length = model.status === "ready" && !model.isSample ? shoeLength(sizeUs) : 1;
  const show3d = selected === "3d" && model.status === "ready";
  const photo = photos.find((p) => p.view === selected) ?? photos[0];
  return (
    <div className="viewer">
      <div className="stage">
        {show3d ? (
          <model-viewer src={model.url} alt={`3D preview of ${title}`} camera-controls auto-rotate shadow-intensity="1" touch-action="pan-y" ar ar-scale="fixed" scale={`${length} ${length} ${length}`} />
        ) : (
          <Image src={`/files/${photo.file}`} alt={`${title}, ${photo.view}`} width={1200} height={900} priority />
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
      {/* A full page load, so the camera page starts clean. */}
      {model.status === "ready" && <a className="button" href={`/sneakers/${listingId}/try-on`}>Try on your feet</a>}
      {model.status === "processing" && <p role="status">Making the 3D preview. This takes about 3 minutes, and you can leave this page.</p>}
      {show3d && (
        <p className="notice">
          {model.isSample ? "Sample 3D shoe, not this pair. " : "Made by AI, which can hide wear. "}Use the photos to judge condition.
        </p>
      )}
    </div>
  );
}
