"use client";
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
  /** Length in metres. Models are 1 metre long, and AR needs the real size. */
  length?: number;
  /** Lets people walk around it in their room. Leave off where it's only decoration. */
  room?: boolean;
};

/** A shoe that spins into a tilted pose, turns with the pointer, and straightens when someone drags it. */
export function Shoe3d({ src, alt, length = 1, room = false }: Props) {
  const ref = useRef<ModelViewer>(null);
  const [ready, setReady] = useState(false);
  const [held, setHeld] = useState(false);
  const [canPlace, setCanPlace] = useState(false);

  useEffect(() => {
    const viewer = ref.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onLoad = () => {
      setReady(true);
      setCanPlace(viewer.canActivateAR);
      viewer.setAttribute("camera-orbit", orbit(REST));
    };
    if (still) viewer.setAttribute("camera-orbit", orbit(REST));
    viewer.addEventListener("load", onLoad);
    // A cached model can finish loading before this runs.
    if (viewer.loaded) onLoad();
    void import("@google/model-viewer");

    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || still || viewer.dataset.held) return;
      viewer.setAttribute("camera-orbit", orbit(REST + (event.clientX / innerWidth - 0.5) * 50));
    };
    addEventListener("pointermove", follow);
    return () => {
      viewer.removeEventListener("load", onLoad);
      removeEventListener("pointermove", follow);
    };
  }, []);

  return (
    <>
      <model-viewer
        ref={ref} className="shoe-3d" data-ready={ready || undefined} data-held={held || undefined} onPointerDown={() => setHeld(true)}
        src={src} alt={alt} scale={`${length} ${length} ${length}`} ar={room} ar-scale="fixed"
        camera-controls camera-orbit={orbit(REST - 250)} interpolation-decay="160" disable-zoom={!room}
        interaction-prompt="none" touch-action="pan-y" shadow-intensity="0" exposure="1.1"
      >
        {/* Replaces the library's own button, which would be tilted with the shoe. */}
        <span slot="ar-button" hidden />
      </model-viewer>
      {room && canPlace && <button className="button light place" onClick={() => ref.current?.activateAR()}>View in your room</button>}
    </>
  );
}
