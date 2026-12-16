"use client";
import { useRef, useState } from "react";

/** Both panels stay in the page, so search engines and screen readers can find them. */
export function PairTabs({ tabs }: { tabs: { label: string; content: React.ReactNode }[] }) {
  const [open, setOpen] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  function onKeyDown(event: React.KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = (open + step + tabs.length) % tabs.length;
    setOpen(next);
    buttons.current[next]?.focus();
  }
  return (
    <div className="tabs">
      <div role="tablist" onKeyDown={onKeyDown}>
        {tabs.map((t, i) => (
          <button key={t.label} ref={(el) => { buttons.current[i] = el; }} role="tab" id={`tab-${i}`} aria-controls={`panel-${i}`} aria-selected={i === open} tabIndex={i === open ? 0 : -1} onClick={() => setOpen(i)}>{t.label}</button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div key={t.label} role="tabpanel" id={`panel-${i}`} aria-labelledby={`tab-${i}`} hidden={i !== open}>{t.content}</div>
      ))}
    </div>
  );
}
