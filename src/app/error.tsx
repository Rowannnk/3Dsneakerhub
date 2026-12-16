"use client";
import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="empty">
      <h1>That didn&apos;t work</h1>
      <p>Something went wrong on our side, or you don&apos;t have access to this.</p>
      <button className="button" onClick={() => retry()}>Try again</button>
      <Link href="/">See sneakers for sale</Link>
    </div>
  );
}
