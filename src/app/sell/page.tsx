import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { SellForm } from "./sell-form";

export const metadata: Metadata = { title: "Sell a pair" };

export default async function Sell() {
  if (!(await currentUser())) redirect("/sign-in?next=/sell");
  return <SellForm />;
}
