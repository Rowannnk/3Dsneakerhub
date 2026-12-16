import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import Link from "next/link";
import { CartLink } from "@/components/cart-link";
import { Icon } from "@/components/icons";
import { HeaderLinks, TabBar } from "@/components/site-nav";
import { currentUser } from "@/lib/auth";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "SneakerX", template: "%s | SneakerX" },
  description: "Used sneakers, shown as they really are.",
};

// Colours the phone browser's own bars to match the top of the page.
export const viewport: Viewport = { themeColor: "#2c5a4a" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="en" className={archivo.className}>
      <body>
        <header className="site-header">
          <Link href="/" className="logo">SneakerX</Link>
          <HeaderLinks />
          <div className="header-actions">
            <CartLink />
            <Link href="/sell" className="button" aria-label="Sell a pair"><Icon name="plus" /><span className="wide-only">Sell a pair</span></Link>
            {user
              ? <Link href="/my" className="avatar wide-only" aria-label="Account">{user.name.slice(0, 1).toUpperCase()}</Link>
              : <Link href="/sign-in" className="wide-only">Sign in</Link>}
          </div>
        </header>
        <main>{children}</main>
        <TabBar />
      </body>
    </html>
  );
}
