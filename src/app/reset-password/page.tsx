import "../sign-in/sign-in.css";
import type { Metadata } from "next";
import { ResetForm } from "./reset-form";

// The address holds a secret, so it isn't passed on to any other site.
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <ResetForm token={(await searchParams).token ?? ""} />;
}
