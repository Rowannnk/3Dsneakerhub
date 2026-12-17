"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type ModelViewer = HTMLElement & { loaded?: boolean; canActivateAR: boolean; activateAR(): Promise<void> };

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- how React types custom elements
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string; alt?: string; scale?: string; ar?: boolean; "ar-scale"?: string; "touch-action"?: string;
        "camera-controls"?: boolean; "camera-orbit"?: string; "interpolation-decay"?: string;
        "disable-zoom"?: boolean; "interaction-prompt"?: string; "shadow-intensity"?: string; exposure?: string;
      };
    }
  }
}

// Toe pointing left, seen from a little above.
const REST = 180;
const orbit = (theta: number) => `${theta}deg 76deg 92%`;

type Props = {
  src: string;
  alt: string;
  /** A photo to show until the model is ready, and instead of it if 3D can't run. */
  photo?: string;
  /** Length in metres. Models are 1 metre long, and AR needs the real size. */
  length?: number;
  /** Lets people walk around it in their room. Leave off where it's only decoration. */
  room?: boolean;
};

/** A shoe that spins into a tilted pose, turns with the pointer, and straightens when someone turns it. */
export function Shoe3d({ src, alt, photo, length = 1, room = false }: Props) {
  const ref = useRef<ModelViewer>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [held, setHeld] = useState(false);
  const [canPlace, setCanPlace] = useState(false);

  useEffect(() => {
    const viewer = ref.current!;
    const listeners = new AbortController();
    const { signal } = listeners;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) viewer.setAttribute("camera-orbit", orbit(REST));

    const onFail = () => setState("failed");
    const onLoad = () => {
      // The library reports success even when the browser can't draw 3D.
      if (!document.createElement("canvas").getContext("webgl2")) return onFail();
      setState("ready");
      setCanPlace(viewer.canActivateAR);
      viewer.setAttribute("camera-orbit", orbit(REST));
    };
    viewer.addEventListener("load", onLoad, { signal });
    viewer.addEventListener("error", onFail, { signal });
    viewer.addEventListener("camera-change", (event) => {
      if ((event as CustomEvent<{ source: string }>).detail.source === "user-interaction") setHeld(true);
    }, { signal });
    // A cached model can finish loading before this runs.
    if (viewer.loaded) onLoad();
    import("@google/model-viewer").catch(() => signal.aborted || onFail());
    // The library checks for AR in the background, sometimes after the model has loaded.
    (navigator as Navigator & { xr?: { isSessionSupported(mode: string): Promise<boolean> } }).xr
      ?.isSessionSupported("immersive-ar").then((ok) => ok && !signal.aborted && setCanPlace(true), () => {});

    addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || event.buttons || still || "held" in viewer.dataset) return;
      viewer.setAttribute("camera-orbit", orbit(REST + (event.clientX / innerWidth - 0.5) * 50));
    }, { signal });
    return () => listeners.abort();
  }, []);

  return (
    <>
      {photo && state !== "ready" && (
        <div className="shoe-photo">
          <Image src={photo} alt={state === "failed" ? alt.replace("3D preview", "Photo") : ""} width={1200} height={900} sizes="(max-width: 760px) 100vw, 60vw" loading="eager" />
          <span role="status">{state === "failed" ? "3D can't be shown here, so this is a photo" : "Loading 3D…"}</span>
        </div>
      )}
      <model-viewer
        ref={ref} className="shoe-3d" data-ready={state === "ready" || undefined} data-held={held || undefined}
        src={src} alt={alt} scale={`${length} ${length} ${length}`} ar={room} ar-scale="fixed"
        camera-controls camera-orbit={orbit(REST - 250)} interpolation-decay="160" disable-zoom
        interaction-prompt="none" touch-action="pan-y" shadow-intensity="0" exposure="1.1"
      >
        {/* Replaces the library's own button, which would be tilted with the shoe. */}
        <span slot="ar-button" hidden />
      </model-viewer>
      {room && canPlace && state === "ready" && <button className="button light place" onClick={() => ref.current?.activateAR()}>View in your room</button>}
    </>
  );
}
