import Link from "next/link";
import type { BrandCount } from "@/lib/listings";

export function BrandTiles({ brands, row = false }: { brands: BrandCount[]; row?: boolean }) {
  return (
    <ul className="brands" data-row={row || undefined}>
      {brands.map((b) => (
        <li key={b.name}>
          <Link href={`/browse?brand=${encodeURIComponent(b.name)}`}>
            <span className="brand-mark">
              {b.logo ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d={b.logo} /></svg> : <span aria-hidden="true">{b.name}</span>}
            </span>
            <span className="brand-name">{b.name}</span>
            <span className="muted">{b.pairs ? `${b.pairs} ${b.pairs === 1 ? "pair" : "pairs"}` : "None yet"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
