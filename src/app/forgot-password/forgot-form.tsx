"use client";
import Link from "next/link";
import { useActionState } from "react";
import { askForReset } from "./actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(askForReset, null);
  if (state && "sent" in state) {
    return (
      <div className="auth-card">
        <h1>Check your email</h1>
        <p className="muted">If that address has an account, a link is on its way. It works for 30 minutes. Look in your spam folder too.</p>
        <Link href="/sign-in" className="button light">Back to sign in</Link>
      </div>
    );
  }
  return (
    <div className="auth-card">
      <h1>Forgot your password?</h1>
      <p className="muted">We&apos;ll email you a link to choose a new one.</p>
      <form action={action} className="stack">
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        {state && <p className="error" role="alert">{state.error}</p>}
        <button className="button" disabled={pending}>Email me a link</button>
      </form>
    </div>
  );
}
