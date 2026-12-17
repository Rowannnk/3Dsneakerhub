import type { ReactNode } from "react";

/** Calm stand-in for a page while it loads. Screen readers hear the label; the grey shapes are hidden from them. */
export function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

export function Bone({ w = "100%", h, className = "" }: { w?: string | number; h?: number; className?: string }) {
  return <span className={`bone ${className}`} style={{ width: w, height: h }} />;
}

export function BoneCards({ count = 8 }: { count?: number }) {
  return (
    <ul className="grid">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="card">
          <Bone className="bone-photo" />
          <div className="bone-text"><Bone w="70%" /><Bone w="45%" h={16} /><Bone w="30%" h={26} /></div>
        </li>
      ))}
    </ul>
  );
}

export function BonePills({ count = 5 }: { count?: number }) {
  return (
    <div className="pills">
      {Array.from({ length: count }, (_, i) => <Bone key={i} w={i ? 96 : 56} h={46} className="bone-pill" />)}
    </div>
  );
}
