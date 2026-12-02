"use client";

import { useActionState, useEffect, useState } from "react";
import { BULK_FORM } from "@/lib/constants";
import { bulkUpdateStatus, type BulkState } from "./actions";

const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>(`input[type=checkbox][form="${BULK_FORM}"][name=ids]`));

/** Toolbar above the Orders table: tick orders in the list, then move them all at once. */
export default function BulkBar() {
  const [state, action, pending] = useActionState<BulkState, FormData>(bulkUpdateStatus, {});
  const [count, setCount] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const sync = () => { const b = boxes(); setTotal(b.length); setCount(b.filter((x) => x.checked).length); };
    sync();
    // Recount when ticks change and when the list re-renders (filters, or after a bulk change).
    document.addEventListener("change", sync);
    const table = document.querySelector("main");
    const observer = new MutationObserver(sync);
    if (table) observer.observe(table, { childList: true, subtree: true });
    return () => { document.removeEventListener("change", sync); observer.disconnect(); };
  }, []);

  // After a bulk change the list re-renders; clear the ticks so nothing gets moved twice by accident.
  useEffect(() => {
    if (!state.message) return;
    boxes().forEach((b) => { b.checked = false; });
    setCount(0);
  }, [state]);

  const toggleAll = (on: boolean) => { boxes().forEach((b) => { b.checked = on; }); setCount(on ? boxes().length : 0); };

  if (total === 0) return null;
  return (
    <form id={BULK_FORM} action={action} className="no-print mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" className="h-4 w-4" checked={count > 0 && count === total} onChange={(e) => toggleAll(e.target.checked)} aria-label="Tick all orders on this page" />
        {count > 0 ? <b className="text-slate-900">{count} selected</b> : "Tick orders to change many at once"}
      </label>
      <div className="ml-auto flex gap-2">
        <button name="status" value="PROCESSING" disabled={pending || count === 0} className="btn-secondary btn-sm disabled:opacity-50">Mark Processing</button>
        <button name="status" value="READY" disabled={pending || count === 0} className="btn-primary btn-sm disabled:opacity-50">Mark Ready</button>
      </div>
      {pending && <p className="w-full text-sm text-slate-500">Saving…</p>}
      {!pending && state.message && (state.message.startsWith("0 ")
        ? <p className="w-full text-sm text-amber-700">{state.message}</p>
        : <p className="w-full text-sm text-emerald-700">✓ {state.message}</p>)}
      {!pending && state.error && <p className="w-full text-sm text-rose-700">{state.error}</p>}
    </form>
  );
}
