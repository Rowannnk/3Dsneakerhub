"use client";
import { useEffect, useState } from "react";
import { Shoe3d } from "@/components/shoe-3d";

/** The orange panel with a sample shoe. Phones get no panel, so they skip the model download too. */
export function AuthArt() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = matchMedia("(min-width: 761px)");
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return (
    <div className="auth-art">
      <div className="panel" />
      {wide && <Shoe3d src="/samples/shoe.glb" alt="3D preview of a sample sneaker" />}
      <p className="auth-caption"><strong>Sample 3D shoe</strong><span className="muted">Drag to turn it</span></p>
    </div>
  );
}
