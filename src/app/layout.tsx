import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { signOut } from "./actions";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: { default: "SneakerX", template: "%s | SneakerX" },
  description: "Used sneakers, shown as they really are.",
};

// Colours the phone browser's own bars to match the top of the page.
export const viewport: Viewport = { themeColor: "#4f5155" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="en" className={archivo.className}>
      <body>
        <header className="site-header">
          <Link href="/" className="logo">SneakerX</Link>
          <nav>
            {user ? (
              <>
                <Link href="/my">My listings</Link>
                <form action={signOut}><button className="link">Sign out</button></form>
              </>
            ) : (
              <Link href="/sign-in">Sign in</Link>
            )}
            <Link href="/sell" className="button">Sell<span className="wide-only">&nbsp;a pair</span></Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
