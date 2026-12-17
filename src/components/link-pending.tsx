"use client";

import { useLinkStatus } from "next/link";

/** Put inside a Link. Outlines it while the next page loads. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span className="link-pending" data-pending={pending || undefined} aria-hidden="true" />;
}
