import type { Metadata } from "next";
import { canMail } from "@/lib/mail";
import { safePath } from "@/lib/next-path";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthForm canReset={canMail} next={safePath((await searchParams).next)} />;
}
