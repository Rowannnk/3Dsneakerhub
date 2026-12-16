"use client";
import "./try-on.css";
import { useRef, useState } from "react";
import { CameraError, startTryOn } from "./foot-tracking";
import { drawSkeleton } from "./skeleton";

type Props = { listingId: string; title: string; modelUrl: string; isSample: boolean; debug: boolean };

export function TryOn({ listingId, title, modelUrl, isSample, debug }: Props) {
  const video = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const skeleton = useRef<HTMLCanvasElement>(null);
  const [showSkeleton, setShowSkeleton] = useState(debug);
  const [state, setState] = useState<"intro" | "loading" | "running">("intro");
  const [feet, setFeet] = useState(0);
  const [error, setError] = useState("");

  async function start() {
    setState("loading");
    setError("");
    try {
      await startTryOn({ modelUrl, video: video.current!, overlay: overlay.current!, onFeet: (found) => {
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
      {state !== "running" && (
        <div className="try-on-intro">
          <h1>Try on {title}</h1>
          <p>Stand up and point your phone&apos;s back camera down at your feet. Good light helps, and so does lifting long trousers above the ankle.</p>
          <p>The video stays on your phone. This shows the look, not whether the size fits.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" onClick={start} disabled={state === "loading"}>{state === "loading" ? "Loading…" : "Start camera"}</button>
        </div>
      )}
      {state === "running" && (
        <p className="try-on-hint" role="status">
          {feet ? (isSample ? "Sample shoe, not this pair" : "Shows the look, not the fit") : "Point the camera at your feet"}
        </p>
      )}
      {debug && state === "running" && (
        <button className="button light try-on-debug" onClick={() => setShowSkeleton(!showSkeleton)}>{showSkeleton ? "Hide points" : "Show points"}</button>
      )}
      {/* A full page load, so leaving always turns the camera off. */}
      <a className="button light try-on-close" href={`/sneakers/${listingId}`}>Close</a>
    </div>
  );
}
