"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { checkReferralCode, createOrder, lastOrderFor, searchCustomers, type OrderState } from "../actions";
import type { PickCustomer as Customer } from "@/lib/customer-pick";
import type { RepeatOrder } from "@/lib/repeat";
import { lineAmount, money, orderCode, orderTotals, parsePaise, percentOf, rupees } from "@/lib/format";
import LocalDateTimeInput from "@/components/LocalDateTimeInput";
import { INTAKE_LABEL, PAYMENT_METHODS, REFERRAL_NEW_PERCENT, REFERRAL_REWARD_PERCENT, RETURN_LABEL } from "@/lib/constants";

type Service = { id: string; name: string; unit: string; price: number };
/** quantity and unitPrice are what the person typed (unitPrice in rupees); amounts are worked out in paise. */
type Line = { key: number; serviceId: string | null; description: string; quantity: string; unitPrice: string };

/** Rupees typed into a box -> paise (0 while the box is blank or half-typed). */
const typedPaise = (s: string) => { const v = parsePaise(s); return Number.isFinite(v) ? v : 0; };
const lineTotal = (l: Line) => lineAmount(Number(l.quantity) || 0, typedPaise(l.unitPrice));

const toLines = (r: RepeatOrder | null | undefined): Line[] =>
  (r?.items ?? []).map((i, n) => ({ key: n + 1, serviceId: i.serviceId, description: i.description, quantity: String(i.quantity), unitPrice: String(rupees(i.unitPrice)) }));

export default function OrderForm({ initialCustomer, recent, services, currency, taxRate, defaultDue, repeat }: {
  initialCustomer: Customer | null; recent: Customer[]; services: Service[]; currency: string; taxRate: number; defaultDue: string; repeat?: RepeatOrder | null;
}) {
  const defaultCustomerId = initialCustomer?.id;
  const [state, action, pending] = useActionState<OrderState, FormData>(createOrder, {});
  const [selected, setSelected] = useState<Customer | null>(initialCustomer);
  const customerId = selected?.id ?? "";
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Customer[]>(recent);
  const [searching, setSearching] = useState(false);
  const [lines, setLines] = useState<Line[]>(() => toLines(repeat));
  const [discount, setDiscount] = useState("0");
  const [paidNow, setPaidNow] = useState("0");
  const [nextKey, setNextKey] = useState(() => (repeat?.items.length ?? 0) + 1);
  const [refCode, setRefCode] = useState("");
  const [refCheck, setRefCheck] = useState<{ code: string; customerId: string; ok: boolean; message: string } | null>(null);
  const [checking, startCheck] = useTransition();
  const [useReward, setUseReward] = useState(true);
  const [intake, setIntake] = useState<"WALK_IN" | "PICKUP">(repeat?.intake === "PICKUP" ? "PICKUP" : "WALK_IN");
  const [returnMode, setReturnMode] = useState<"COLLECT" | "DELIVERY">(repeat?.returnMode === "DELIVERY" ? "DELIVERY" : "COLLECT");
  const [address, setAddress] = useState<string | null>(repeat?.address ?? null); // null = use the customer's saved address
  const [express, setExpress] = useState(repeat?.express ?? false);
  const [repeated, setRepeated] = useState<{ customerId: string; number: number } | null>(repeat && defaultCustomerId ? { customerId: defaultCustomerId, number: repeat.number } : null);
  const [repeatMsg, setRepeatMsg] = useState("");
  const [loadingRepeat, startRepeat] = useTransition();

  const home = intake === "PICKUP" || returnMode === "DELIVERY";
  const addressValue = address ?? selected?.address ?? "";
  const codeTyped = refCode.trim().toUpperCase();
  // A check result only counts for the exact code + customer it was made for.
  const codeValid = !!refCheck?.ok && refCheck.code === codeTyped && refCheck.customerId === customerId;
  const rewardOn = !!selected && selected.rewards > 0 && useReward;
  const checkCode = () => {
    if (!codeTyped) return;
    startCheck(async () => {
      const r = await checkReferralCode(codeTyped, customerId);
      setRefCheck({ code: codeTyped, customerId, ...r });
    });
  };

  // Search customers on the server as the user types (debounced; answers for an older search are ignored).
  useEffect(() => {
    const q = search.trim();
    if (!q) { setResults(recent); setSearching(false); return; }
    let live = true;
    setSearching(true);
    const t = setTimeout(async () => {
      const r = await searchCustomers(q).catch(() => null);
      if (!live) return;
      setSearching(false);
      if (r) setResults(r);
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [search, recent]);
  // Keep the chosen customer in the list even when the current search doesn't match them.
  const options = selected && !results.some((c) => c.id === selected.id) ? [selected, ...results] : results;

  const addService = (id: string) => {
    const s = services.find((x) => x.id === id);
    if (!s) return;
    setLines([...lines, { key: nextKey, serviceId: s.id, description: s.name, quantity: "1", unitPrice: String(rupees(s.price)) }]);
    setNextKey(nextKey + 1);
  };
  const addCustom = () => {
    setLines([...lines, { key: nextKey, serviceId: null, description: "", quantity: "1", unitPrice: "0" }]);
    setNextKey(nextKey + 1);
  };
  const repeatLast = () => {
    if (!customerId) return;
    if (lines.length > 0 && !window.confirm("Replace the items already in this order with the customer's last order?")) return;
    setRepeatMsg("");
    startRepeat(async () => {
      const r = await lastOrderFor(customerId);
      if (!r || r.items.length === 0) { setRepeatMsg("No earlier order to repeat."); return; }
      const fresh = toLines(r).map((l, n) => ({ ...l, key: nextKey + n }));
      setLines(fresh);
      setNextKey(nextKey + fresh.length);
      setIntake(r.intake === "PICKUP" ? "PICKUP" : "WALK_IN");
      setReturnMode(r.returnMode === "DELIVERY" ? "DELIVERY" : "COLLECT");
      setAddress(r.address);
      setExpress(r.express);
      setRepeated({ customerId, number: r.number });
    });
  };
  const update = (key: number, patch: Partial<Line>) => setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  // Same paise arithmetic as createOrder() on the server, so the preview matches what gets saved.
  const refPercent = (codeValid ? REFERRAL_NEW_PERCENT : 0) + (rewardOn ? REFERRAL_REWARD_PERCENT : 0);
  const { subtotal, tax, total } = orderTotals({ lineAmounts: lines.map(lineTotal), referralPercent: refPercent, manualDiscount: typedPaise(discount), taxRate });

  const payload = JSON.stringify(lines.map((l) => ({ serviceId: l.serviceId, description: l.description, quantity: Number(l.quantity), unitPrice: typedPaise(l.unitPrice) })));

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-3">
      <input type="hidden" name="items" value={payload} />
      <input type="hidden" name="customerId" value={customerId} />

      <div className="space-y-6 lg:col-span-2">
        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">1. Customer</h2>
            <Link href="/customers/new?returnTo=order" className="text-sm text-brand-700 hover:underline">+ New customer</Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input type="search" placeholder="Search name or phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="input" aria-label="Search customers" />
            <select value={customerId} onChange={(e) => setSelected(options.find((c) => c.id === e.target.value) ?? null)} className="input" required>
              <option value="">{searching ? "Searching…" : !search.trim() ? "— Select customer (recent shown, or search) —" : results.length === 0 ? "— No match —" : `— Select (${results.length}${results.length >= 25 ? "+" : ""} found) —`}</option>
              {options.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone}{c.rewards > 0 ? " · 🎁 reward" : ""}</option>)}
            </select>
          </div>

          {selected && selected.rewards > 0 && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              <div className="font-medium">🎁 {REFERRAL_REWARD_PERCENT}% referral discount available</div>
              <div className="text-emerald-800">
                {selected.name} referred someone who used their code{selected.rewards > 1 ? ` (${selected.rewards} rewards waiting, one is used per order)` : ""}.
              </div>
              <label className="mt-2 flex items-center gap-2">
                <input type="checkbox" name="useReward" checked={useReward} onChange={(e) => setUseReward(e.target.checked)} className="h-4 w-4" />
                Apply {REFERRAL_REWARD_PERCENT}% off to this order
              </label>
            </div>
          )}

          {selected?.isNew && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
              <div className="mb-2 font-medium">Referral code <span className="font-normal text-slate-500">(new customer gets {REFERRAL_NEW_PERCENT}% off)</span></div>
              <div className="flex gap-2">
                <input name="referralCode" value={refCode} placeholder="e.g. RAHU7K2P" autoComplete="off"
                  onChange={(e) => setRefCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); checkCode(); } }}
                  onBlur={() => { if (codeTyped && refCheck?.code !== codeTyped) checkCode(); }}
                  className="input max-w-xs uppercase" />
                <button type="button" onClick={checkCode} disabled={!codeTyped || checking} className="btn-secondary">{checking ? "Checking…" : "Apply"}</button>
                {refCode && <button type="button" onClick={() => { setRefCode(""); setRefCheck(null); }} className="text-xs text-slate-500 hover:underline">Clear</button>}
              </div>
              {refCheck && refCheck.code === codeTyped && refCheck.customerId === customerId && (
                <p className={`mt-2 ${refCheck.ok ? "text-emerald-700" : "text-rose-700"}`}>
                  {refCheck.ok ? `✓ ${refCheck.message}. ${REFERRAL_NEW_PERCENT}% off applied; they'll get ${REFERRAL_REWARD_PERCENT}% off their next order.` : refCheck.message}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">2. Items</h2>
            {selected && selected.orders > 0 && (
              <button type="button" onClick={repeatLast} disabled={loadingRepeat} className="btn-secondary btn-sm">{loadingRepeat ? "Loading…" : "↻ Repeat last order"}</button>
            )}
          </div>
          {repeated && repeated.customerId === customerId && lines.length > 0 && (
            <p className="mb-3 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">Filled in from order {orderCode(repeated.number)} at today&apos;s prices. Change quantities if this week is different.</p>
          )}
          {repeatMsg && <p className="mb-3 text-sm text-slate-500">{repeatMsg}</p>}
          <div className="mb-4 flex flex-wrap gap-2">
            {services.map((s) => (
              <button type="button" key={s.id} onClick={() => addService(s.id)} className="rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs text-brand-700 hover:bg-brand-100">
                + {s.name} <span className="text-brand-700/60">({money(s.price, currency)}/{s.unit})</span>
              </button>
            ))}
            <button type="button" onClick={addCustom} className="rounded-full border border-slate-300 px-3 py-1 text-xs hover:bg-slate-50">+ Custom item</button>
          </div>
          {lines.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">Click a service above to add it to the order.</p>
          ) : (
            <div className="space-y-2">
              <div className="hidden grid-cols-[minmax(0,1fr)_64px_84px_76px_20px] gap-2 text-xs font-medium uppercase text-slate-500 sm:grid">
                <span>Description</span><span>Qty</span><span>Unit price</span><span className="text-right">Amount</span><span />
              </div>
              {lines.map((l) => (
                <div key={l.key} className="grid grid-cols-[64px_minmax(0,1fr)_auto_28px] items-center gap-2 rounded-lg border border-slate-200 p-2 sm:grid-cols-[minmax(0,1fr)_64px_84px_76px_20px] sm:rounded-none sm:border-0 sm:p-0">
                  <input value={l.description} onChange={(e) => update(l.key, { description: e.target.value })} className="input col-span-4 sm:col-span-1" placeholder="Item description" required />
                  <input value={l.quantity} onChange={(e) => update(l.key, { quantity: e.target.value })} type="number" inputMode="decimal" min="0.001" step="any" className="input" />
                  <input value={l.unitPrice} onChange={(e) => update(l.key, { unitPrice: e.target.value })} type="number" min="0" step="0.01" className="input" />
                  <span className="min-w-16 text-right text-sm font-medium">{money(lineTotal(l), currency)}</span>
                  <button type="button" onClick={() => setLines(lines.filter((x) => x.key !== l.key))} className="h-8 text-xl text-slate-400 hover:text-rose-600" aria-label="Remove">×</button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card grid gap-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">3. Pickup &amp; delivery</h2>
          <fieldset>
            <legend className="label">How do the clothes come in?</legend>
            <div className="flex gap-2">
              {(["WALK_IN", "PICKUP"] as const).map((m) => (
                <label key={m} className={`flex-1 cursor-pointer rounded-lg border px-3 py-2 text-center text-sm ${intake === m ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-slate-200 hover:bg-slate-50"}`}>
                  <input type="radio" name="intake" value={m} checked={intake === m} onChange={() => setIntake(m)} className="sr-only" />
                  {m === "WALK_IN" ? "🏪 " : "🏠 "}{INTAKE_LABEL[m]}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="label">How do they go back?</legend>
            <div className="flex gap-2">
              {(["COLLECT", "DELIVERY"] as const).map((m) => (
                <label key={m} className={`flex-1 cursor-pointer rounded-lg border px-3 py-2 text-center text-sm ${returnMode === m ? "border-brand-500 bg-brand-50 font-medium text-brand-700" : "border-slate-200 hover:bg-slate-50"}`}>
                  <input type="radio" name="returnMode" value={m} checked={returnMode === m} onChange={() => setReturnMode(m)} className="sr-only" />
                  {m === "COLLECT" ? "🏪 " : "🚚 "}{RETURN_LABEL[m]}
                </label>
              ))}
            </div>
          </fieldset>
          {home && (
            <label className={intake === "PICKUP" ? "" : "sm:col-span-2"}><span className="label">Address for {intake === "PICKUP" && returnMode === "DELIVERY" ? "pickup & delivery" : intake === "PICKUP" ? "pickup" : "delivery"} *</span>
              <input name="address" value={addressValue} onChange={(e) => setAddress(e.target.value)} required className="input" placeholder="House no., street, area" /></label>
          )}
          {intake === "PICKUP" && (
            <label><span className="label">Pickup date &amp; time</span>
              <LocalDateTimeInput name="pickupAt" /></label>
          )}
        </section>

        <section className="card grid gap-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">4. Details</h2>
          <label><span className="label">Due date</span><input name="dueAt" type="date" defaultValue={defaultDue} className="input" /></label>
          <label className="flex items-center gap-2 pt-5 text-sm"><input type="checkbox" name="express" checked={express} onChange={(e) => setExpress(e.target.checked)} className="h-4 w-4" /> Express / urgent</label>
          <label className="sm:col-span-2"><span className="label">Notes (stains, special care, delivery…)</span><textarea name="notes" rows={2} className="input" /></label>
        </section>
      </div>

      <aside className="card h-fit space-y-3 lg:sticky lg:top-6">
        <h2 className="font-semibold">Summary</h2>
        <div className="flex justify-between text-sm"><span>Subtotal</span><span>{money(subtotal, currency)}</span></div>
        {codeValid && <div className="flex justify-between text-sm text-emerald-700"><span>Referral – new customer ({REFERRAL_NEW_PERCENT}%)</span><span>−{money(percentOf(subtotal, REFERRAL_NEW_PERCENT), currency)}</span></div>}
        {rewardOn && <div className="flex justify-between text-sm text-emerald-700"><span>Referral reward ({REFERRAL_REWARD_PERCENT}%)</span><span>−{money(percentOf(subtotal, REFERRAL_REWARD_PERCENT), currency)}</span></div>}
        <label className="flex items-center justify-between gap-3 text-sm"><span>{refPercent > 0 ? "Extra discount" : "Discount"}</span>
          <input name="discount" value={discount} onChange={(e) => setDiscount(e.target.value)} type="number" min="0" step="0.01" className="input w-28 text-right" /></label>
        {taxRate > 0 && <div className="flex justify-between text-sm"><span>Tax ({taxRate}%)</span><span>{money(tax, currency)}</span></div>}
        <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-semibold"><span>Total</span><span>{money(total, currency)}</span></div>
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <div className="text-xs font-medium uppercase text-slate-500">Advance / payment now</div>
          <div className="flex gap-2">
            <input name="paidNow" value={paidNow} onChange={(e) => setPaidNow(e.target.value)} type="number" min="0" step="0.01" className="input" />
            <select name="method" className="input w-28">{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
          </div>
          <button type="button" onClick={() => setPaidNow(String(rupees(total)))} className="text-xs text-brand-700 hover:underline">Paid in full</button>
        </div>
        {selected?.isNew && !!codeTyped && !codeValid && !checking && <p className="text-xs text-amber-700">Apply or clear the referral code before creating the order.</p>}
        {state.error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p>}
        <button className="btn-primary w-full py-2.5" disabled={pending || checking || !customerId || lines.length === 0 || (!!selected?.isNew && !!codeTyped && !codeValid)}>{pending ? "Creating…" : "Create order"}</button>
      </aside>
    </form>
  );
}
