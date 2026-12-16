"use client";
import Link from "next/link";
import { useEffect } from "react";
import { StatePage } from "./state-page";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <StatePage title="That didn't work">
      <p>Something went wrong on our side, or you don&apos;t have access to this.</p>
      <div className="actions">
        <button className="button" onClick={() => retry()}>Try again</button>
        <Link href="/" className="button light">See sneakers for sale</Link>
      </div>
    </StatePage>
  );
}
