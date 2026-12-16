import type { Metadata } from "next";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthForm next={(await searchParams).next === "/sell" ? "/sell" : "/my"} />;
}
