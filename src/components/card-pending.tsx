"use client";

import { useLinkStatus } from "next/link";

/** Put inside a card's Link. Outlines the card while the pair page loads. */
export function CardPending() {
  const { pending } = useLinkStatus();
  return <span className="card-pending" data-pending={pending || undefined} aria-hidden="true" />;
}
