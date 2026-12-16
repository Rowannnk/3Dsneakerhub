"use client";
import Link from "next/link";
import { useActionState } from "react";
import { choosePassword } from "../forgot-password/actions";

export function ResetForm({ token }: { token: string }) {
  const [error, action, pending] = useActionState(choosePassword, null);
  return (
    <div className="auth-card">
      <h1>Choose a new password</h1>
      <p className="muted">This signs you out everywhere else.</p>
      <form action={action} className="stack">
        <input type="hidden" name="token" value={token} />
        <label>New password<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={200} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={pending}>Save password</button>
      </form>
      <Link href="/forgot-password">Ask for a new link</Link>
    </div>
  );
}
