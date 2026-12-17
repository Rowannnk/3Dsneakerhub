"use client";
import "./sign-in.css";
import Link from "next/link";
import { useState } from "react";
import { DROPPED, useFormAction } from "@/lib/use-form-action";
import { authenticate } from "../actions";
import { AuthArt } from "./auth-art";

const REASONS: Record<string, string> = {
  "/sell": "You need an account to sell a pair.",
  "/checkout": "You need an account to buy, so you can follow your order.",
};

export function AuthForm({ next, canReset }: { next: string; canReset: boolean }) {
  const [creating, setCreating] = useState(false);
  const { state, pending, form } = useFormAction(authenticate, { error: DROPPED });
  return (
    <div className="auth">
      <div className="auth-card">
        <h1>{creating ? "Create your account" : "Sign in"}</h1>
        <p className="muted">{REASONS[next] ?? "Buy, sell and follow your orders."}</p>
        <form {...form} className="stack">
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="mode" value={creating ? "create" : "sign-in"} />
          {creating && <label>Name<input name="name" autoComplete="name" required maxLength={60} /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password
            <input name="password" type="password" required minLength={8} autoComplete={creating ? "new-password" : "current-password"} />
          </label>
          {state && <p className="error" role="alert">{state.error}</p>}
          <button className="button" disabled={pending}>{creating ? "Create account" : "Sign in"}</button>
        </form>
        {canReset && !creating && <Link href="/forgot-password" className="link-line">Forgot your password?</Link>}
        <button className="link" onClick={() => setCreating(!creating)}>
          {creating ? "I already have an account" : "Create an account"}
        </button>
      </div>
      <AuthArt />
    </div>
  );
}
