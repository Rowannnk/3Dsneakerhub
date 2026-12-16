import type { Metadata } from "next";
import { safePath } from "@/lib/next-path";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthForm next={safePath((await searchParams).next)} />;
}
