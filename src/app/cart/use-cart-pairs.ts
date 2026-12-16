"use client";
import { useEffect, useState } from "react";
import type { CartPair } from "@/lib/listings";

/** Looks up the cart's pairs on the server. Keeps the last answer while a new one loads. */
export function useCartPairs(ids: string[] | null) {
  const [pairs, setPairs] = useState<CartPair[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!ids?.length) return;
    const request = new AbortController();
    fetch(`/api/cart?${new URLSearchParams(ids.map((id) => ["id", id]))}`, { signal: request.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((found: CartPair[]) => { setPairs(found); setFailed(false); })
      .catch(() => request.signal.aborted || setFailed(true));
    return () => request.abort();
  }, [ids, attempt]);
  return { pairs: pairs && ids && pairs.filter((p) => ids.includes(p.id)), failed, retry: () => setAttempt(attempt + 1) };
}
