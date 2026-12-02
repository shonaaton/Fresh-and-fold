"use client";

import { useActionState } from "react";
import type { Msg } from "./actions";

/** Generic client wrapper: renders children inside a form wired to a server action, with a status line. */
export function ActionForm({ action, children, submit, className = "" }: {
  action: (s: Msg, fd: FormData) => Promise<Msg>;
  children: React.ReactNode;
  submit: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {children}
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : submit}</button>
        {state.ok && <span className="text-sm text-emerald-700">{state.ok}</span>}
        {state.error && <span className="text-sm text-rose-700">{state.error}</span>}
      </div>
    </form>
  );
}
