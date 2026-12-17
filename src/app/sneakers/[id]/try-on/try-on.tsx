"use client";
import "./try-on.css";
import { useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/catalog";
import { Icon } from "@/components/icons";
import { Shoe3d } from "@/components/shoe-3d";
import { CartButton } from "../cart-button";
import { CameraError, downloadTracker, startTryOn } from "./foot-tracking";
import { drawSkeleton } from "./skeleton";

type Props = { listingId: string; title: string; sizeUs: number; price: number; canBuy: boolean; photo: string; modelUrl: string; isSample: boolean; debug: boolean };

const STEPS = ["Stand with your toes pointing away from you", "Hold the phone so your feet are near the middle of the screen", "Use good light, and lift long trousers above the ankle"];

export function TryOn({ listingId, title, sizeUs, price, canBuy, photo, modelUrl, isSample, debug }: Props) {
  const video = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const skeleton = useRef<HTMLCanvasElement>(null);
  const [showSkeleton, setShowSkeleton] = useState(debug);
  const [state, setState] = useState<"intro" | "loading" | "running">("intro");
  const [progress, setProgress] = useState(0);
  const [feet, setFeet] = useState(0);
  const [error, setError] = useState("");

  // Starts while people read the instructions, unless they asked their phone to save data.
  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!connection?.saveData) downloadTracker(setProgress).catch(console.error);
  }, []);

  async function start() {
    // Leaving "intro" unmounts the preview shoe, so two 3D renderers never run at once.
    setState("loading");
    setError("");
    try {
      await startTryOn({ modelUrl, video: video.current!, overlay: overlay.current!, onProgress: setProgress, onFeet: (found) => {
        setFeet(found.length);
        if (skeleton.current) drawSkeleton(skeleton.current, found);
      } });
      setState("running");
    } catch (e) {
      console.error(e);
      setError(e instanceof CameraError ? e.message : "Try-on couldn't start on this device. Reload the page to try again.");
      setState("intro");
    }
  }

  return (
    <div className="try-on">
      <canvas ref={video} />
      <canvas ref={overlay} />
      <canvas ref={skeleton} hidden={!showSkeleton} />
      {state === "intro" && (
        <div className="try-on-screen">
          <div className="try-on-pair">
            <div className="scan-frame" />
            <Shoe3d src={modelUrl} photo={photo} alt={`3D preview of ${title}`} />
          </div>
          <div className="try-on-copy">
            <h1>Try on {title}</h1>
            {isSample && <p className="try-on-sample">Sample 3D shoe, not this pair</p>}
            <ol className="try-on-steps">
              {STEPS.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <p className="muted">The video stays on your phone. This shows the look, not whether the size fits.</p>
            {error && <p className="error try-on-error" role="alert">{error}</p>}
            <button className="button" onClick={start}>Start camera</button>
          </div>
        </div>
      )}
      {state === "loading" && (
        <div className="try-on-screen try-on-wait" role="status">
          <h1>Getting your camera ready</h1>
          <p className="muted">If your phone asks, allow camera access.</p>
          <span className="try-on-track" data-waiting={progress === 1 || undefined} aria-hidden><span style={{ width: `${progress * 100}%` }} /></span>
          <button className="button" disabled>{progress < 1 ? `Downloading ${Math.round(progress * 100)}%` : "Starting…"}</button>
        </div>
      )}
      {state === "running" && (
        <div className="try-on-bar">
          <div className="try-on-name">
            <strong>{title}</strong>
            <span className="muted">US {sizeUs}{isSample && ", sample 3D shoe"}</span>
          </div>
          <span className="try-on-price">{formatPrice(price)}</span>
          <div className="try-on-foot">
            <p className="try-on-hint" role="status" data-found={feet > 0 || undefined}>
              {feet ? (isSample ? "Sample shoe, not this pair" : "Shows the look, not the fit") : "Point the camera at your feet"}
            </p>
            {canBuy && <CartButton id={listingId} fullLoad />}
          </div>
        </div>
      )}
      {debug && state === "running" && (
        <button className="button light try-on-debug" onClick={() => setShowSkeleton(!showSkeleton)}>{showSkeleton ? "Hide points" : "Show points"}</button>
      )}
      {/* A full page load, so leaving always turns the camera off. */}
      <a className="button light try-on-close" href={`/sneakers/${listingId}`}><Icon name="close" />Close</a>
    </div>
  );
}
