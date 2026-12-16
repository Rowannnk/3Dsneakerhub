import type { View } from "@/lib/catalog";

const SIDE = "M5 50 C5 43 10 40 18 39 C30 37 38 33 46 26 L54 21 C62 17 68 20 74 16 L92 12 C100 12 104 16 106 24 L112 42 C114 46 114 50 114 52 C114 55 112 57 109 57 L10 57 C7 57 5 55 5 50 Z";

/** A quiet line drawing of a shoe seen from one side, the front or the back. */
export function ShoeOutline({ view, className }: { view: View; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 64" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {(view === "left" || view === "right") && (
        <g transform={view === "right" ? "translate(120 0) scale(-1 1)" : undefined}>
          <path d={SIDE} />
          <path d="M7 48 H113" />
          <path d="M52 27 L60 33 M60 21 L68 28 M70 18 L77 24" />
        </g>
      )}
      {view === "front" && (
        <>
          <path d="M28 54 C23 46 29 38 40 34 L43 17 C45 11 75 11 77 17 L80 34 C91 38 97 46 92 54 C92 56 90 57 88 57 L32 57 C30 57 28 56 28 54 Z" />
          <path d="M27 50 H93" />
          <path d="M51 24 H69 M49 30 H71" />
        </>
      )}
      {view === "back" && (
        <>
          <path d="M33 54 C29 40 36 20 44 12 L76 12 C84 20 91 40 87 54 C87 56 85 57 83 57 L37 57 C35 57 33 56 33 54 Z" />
          <path d="M32 50 H88" />
          <path d="M60 12 V44" />
        </>
      )}
    </svg>
  );
}
