import Link from "next/link";
import { StatePage } from "./state-page";

export default function NotFound() {
  return (
    <StatePage title="This page doesn't exist">
      <p>The link may be old or mistyped.</p>
      <Link href="/" className="button">See sneakers for sale</Link>
    </StatePage>
  );
}
