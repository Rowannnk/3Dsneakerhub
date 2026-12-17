"use client";
import type { OrderAction } from "@/lib/orders";
import { DROPPED, useFormAction } from "@/lib/use-form-action";
import { runAction } from "./actions";

type Props = { orderId: string; action: OrderAction["do"]; label: string; light?: boolean; confirmText?: string; children?: React.ReactNode };

/** One button, with the fields it needs above it. */
export function ActionForm({ orderId, action, label, light, confirmText, children }: Props) {
  const { state: error, pending, form } = useFormAction(runAction, DROPPED);
  return (
    <form {...form} className="stack" onSubmit={(e) => { if (confirmText && !confirm(confirmText)) e.preventDefault(); else form.onSubmit(e); }}>
      <input type="hidden" name="id" value={orderId} />
      <input type="hidden" name="do" value={action} />
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <button className={light ? "button light" : "button"} disabled={pending}>{label}</button>
    </form>
  );
}
