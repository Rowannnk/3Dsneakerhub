import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty">
      <h1>This page doesn&apos;t exist</h1>
      <Link href="/" className="button dark">See sneakers for sale</Link>
    </div>
  );
}
