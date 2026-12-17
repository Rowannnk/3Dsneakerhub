"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, ViewTransition } from "react";
import { Icon } from "@/components/icons";
import { Shoe3d } from "@/components/shoe-3d";
import type { View } from "@/lib/catalog";
import type { Model3d } from "@/lib/model-3d";

// Generated models are always 1 metre long, so AR needs the real length. This is men's US sizing, plus the sole's overhang.
const shoeLength = (sizeUs: number) => ((sizeUs + 22) / 3) * 0.0254 + 0.03;

type Props = { listingId: string; title: string; sizeUs: number; photos: { view: View; file: string }[]; model: Model3d };

export function Viewer({ listingId, title, sizeUs, photos, model }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<View | "3d">(model.status === "ready" ? "3d" : photos[0].view);

  useEffect(() => {
    if (model.status !== "processing") return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function check() {
      const response = await fetch(`/api/models/${listingId}`).catch(() => null);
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

  // The sample shoe already has a real size.
  const length = model.status === "ready" && !model.isSample ? shoeLength(sizeUs) : 1;
  const show3d = selected === "3d" && model.status === "ready";
  const photo = photos.find((p) => p.view === selected) ?? photos[0];
  return (
    <div className="viewer">
      <ViewTransition name={`shoe-${listingId}`} share="shoe" default="none">
        <div className="stage paper">
          {show3d ? (
            <Shoe3d src={model.url} photo={`/files/${photos[0].file}`} alt={`3D preview of ${title}`} length={length} room />
          ) : (
            // Full size, because this is where people judge the wear.
            <Image src={`/files/${photo.file}`} alt={`${title}, ${photo.view}`} width={1200} height={900} unoptimized preload />
          )}
        </div>
      </ViewTransition>
      <div className="thumbs">
        {model.status === "ready" && <button className="thumb-3d" aria-pressed={selected === "3d"} onClick={() => setSelected("3d")}><Icon name="cube" />3D</button>}
        {photos.map((p) => (
          <button key={p.view} aria-pressed={selected === p.view} onClick={() => setSelected(p.view)}>
            <Image src={`/files/${p.file}`} alt={`Show ${p.view} photo`} width={160} height={120} />
          </button>
        ))}
      </div>
      {model.status === "processing" && <p role="status">Making the 3D preview. This takes about 3 minutes, and you can leave this page.</p>}
      {show3d && (
        <p className="muted">
          {model.isSample ? "Sample 3D shoe, not this pair. " : "Made by AI, which can hide wear. "}Use the photos to judge condition.
        </p>
      )}
    </div>
  );
}
