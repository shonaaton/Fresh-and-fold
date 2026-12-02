"use client";

import { useActionState } from "react";
import type { CustomerState } from "./actions";

type C = { name: string; phone: string; email: string | null; address: string | null; notes: string | null };

export default function CustomerForm({ action, customer, returnTo, submitLabel = "Save customer" }: {
  action: (s: CustomerState, fd: FormData) => Promise<CustomerState>;
  customer?: C;
  returnTo?: string;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      <label><span className="label">Full name *</span><input name="name" required defaultValue={customer?.name} className="input" /></label>
      <label><span className="label">Phone *</span><input name="phone" required defaultValue={customer?.phone} className="input" inputMode="tel" /></label>
      <label><span className="label">Email</span><input name="email" type="email" defaultValue={customer?.email ?? ""} className="input" /></label>
      <label><span className="label">Address</span><input name="address" defaultValue={customer?.address ?? ""} className="input" /></label>
      <label className="sm:col-span-2"><span className="label">Notes (preferences, fabric care, etc.)</span><textarea name="notes" rows={2} defaultValue={customer?.notes ?? ""} className="input" /></label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : submitLabel}</button>
        {state.error && <span className="text-sm text-rose-700">{state.error}</span>}
        {state.saved && !pending && <span className="text-sm text-emerald-700">Saved ✓</span>}
      </div>
    </form>
  );
}
