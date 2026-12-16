"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

const isCurrent = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href) || (href === "/my" && path === "/sign-in"));

/** Text links in the header on wide screens. */
export function HeaderLinks() {
  const path = usePathname();
  return (
    <nav className="header-links" aria-label="Main">
      <Link href="/browse" aria-current={isCurrent(path, "/browse") ? "page" : undefined}>Browse</Link>
      <Link href="/brands" aria-current={isCurrent(path, "/brands") ? "page" : undefined}>Brands</Link>
    </nav>
  );
}

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/browse", label: "Browse", icon: "search" },
  { href: "/brands", label: "Brands", icon: "brands" },
  { href: "/my", label: "Account", icon: "account" },
];

/** The bar at the bottom on phones. */
export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tab-bar" aria-label="Main">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} aria-current={isCurrent(path, t.href) ? "page" : undefined}><Icon name={t.icon} />{t.label}</Link>
      ))}
    </nav>
  );
}
