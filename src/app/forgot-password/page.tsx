import "../sign-in/sign-in.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canMail } from "@/lib/mail";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot your password" };

export default function ForgotPassword() {
  if (!canMail) notFound();
  return <ForgotForm />;
}
