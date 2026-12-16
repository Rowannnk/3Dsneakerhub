"use client";
import { useActionState, useState } from "react";
import { authenticate } from "../actions";

export function AuthForm({ next }: { next: string }) {
  const [creating, setCreating] = useState(false);
  const [state, action, pending] = useActionState(authenticate, null);
  return (
    <div className="narrow">
      <h1>{creating ? "Create your account" : "Sign in"}</h1>
      <form action={action} className="stack">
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
      <button className="link" onClick={() => setCreating(!creating)}>
        {creating ? "I already have an account" : "Create an account"}
      </button>
    </div>
  );
}
