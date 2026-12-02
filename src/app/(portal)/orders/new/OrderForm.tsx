"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, useTransition } from "react";
import { checkReferralCode, createOrder, type OrderState } from "../actions";
import LocalDateTimeInput from "@/components/LocalDateTimeInput";
import { INTAKE_LABEL, PAYMENT_METHODS, REFERRAL_NEW_PERCENT, REFERRAL_REWARD_PERCENT, RETURN_LABEL } from "@/lib/constants";

type Customer = { id: string; name: string; phone: string; address: string; isNew: boolean; rewards: number };
type Service = { id: string; name: string; unit: string; price: number };
type Line = { key: number; serviceId: string | null; description: string; quantity: string; unitPrice: string };

const fmt = (n: number, c: string) => `${c}${(Math.round(n * 100) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function OrderForm({ customers, services, currency, taxRate, defaultCustomerId, defaultDue }: {
  customers: Customer[]; services: Service[]; currency: string; taxRate: number; defaultCustomerId?: string; defaultDue: string;
}) {
  const [state, action, pending] = useActionState<OrderState, FormData>(createOrder, {});
  const [customerId, setCustomerId] = useState(defaultCustomerId ?? "");
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState("0");
  const [paidNow, setPaidNow] = useState("0");
  const [nextKey, setNextKey] = useState(1);
  const [refCode, setRefCode] = useState("");
  const [refCheck, setRefCheck] = useState<{ code: string; customerId: string; ok: boolean; message: string } | null>(null);
  const [checking, startCheck] = useTransition();
  const [useReward, setUseReward] = useState(true);
  const [intake, setIntake] = useState<"WALK_IN" | "PICKUP">("WALK_IN");
  const [returnMode, setReturnMode] = useState<"COLLECT" | "DELIVERY">("COLLECT");
  const [address, setAddress] = useState<string | null>(null); // null = use the customer's saved address

  const selected = customers.find((c) => c.id === customerId);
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

  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    return s ? customers.filter((c) => c.name.toLowerCase().includes(s) || c.phone.includes(s)) : customers;
  }, [customers, search]);

  const addService = (id: string) => {
    const s = services.find((x) => x.id === id);
    if (!s) return;
    setLines([...lines, { key: nextKey, serviceId: s.id, description: s.name, quantity: "1", unitPrice: String(s.price) }]);
    setNextKey(nextKey + 1);
  };
  const addCustom = () => {
    setLines([...lines, { key: nextKey, serviceId: null, description: "", quantity: "1", unitPrice: "0" }]);
    setNextKey(nextKey + 1);
  };
  const update = (key: number, patch: Partial<Line>) => setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const subtotal = lines.reduce((a, l) => a + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);
  const refPercent = (codeValid ? REFERRAL_NEW_PERCENT : 0) + (rewardOn ? REFERRAL_REWARD_PERCENT : 0);
  const refDisc = Math.round(subtotal * refPercent) / 100;
  const disc = Math.min(refDisc + Math.max(0, Number(discount) || 0), subtotal);
  const tax = ((subtotal - disc) * taxRate) / 100;
  const total = subtotal - disc + tax;

  const payload = JSON.stringify(lines.map((l) => ({ serviceId: l.serviceId, description: l.description, quantity: Number(l.quantity), unitPrice: Number(l.unitPrice) })));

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
            <input placeholder="Filter by name or phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="input" />
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input" required>
              <option value="">— Select customer ({filtered.length}) —</option>
              {filtered.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.phone}{c.rewards > 0 ? " · 🎁 reward" : ""}</option>)}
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
          <h2 className="mb-3 font-semibold">2. Items</h2>
          <div className="mb-4 flex flex-wrap gap-2">
            {services.map((s) => (
              <button type="button" key={s.id} onClick={() => addService(s.id)} className="rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs text-brand-700 hover:bg-brand-100">
                + {s.name} <span className="text-brand-700/60">({fmt(s.price, currency)}/{s.unit})</span>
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
                  <input value={l.quantity} onChange={(e) => update(l.key, { quantity: e.target.value })} type="number" min="0.01" step="0.01" className="input" />
                  <input value={l.unitPrice} onChange={(e) => update(l.key, { unitPrice: e.target.value })} type="number" min="0" step="0.01" className="input" />
                  <span className="min-w-16 text-right text-sm font-medium">{fmt((Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), currency)}</span>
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
          <label className="flex items-center gap-2 pt-5 text-sm"><input type="checkbox" name="express" className="h-4 w-4" /> Express / urgent</label>
          <label className="sm:col-span-2"><span className="label">Notes (stains, special care, delivery…)</span><textarea name="notes" rows={2} className="input" /></label>
        </section>
      </div>

      <aside className="card h-fit space-y-3 lg:sticky lg:top-6">
        <h2 className="font-semibold">Summary</h2>
        <div className="flex justify-between text-sm"><span>Subtotal</span><span>{fmt(subtotal, currency)}</span></div>
        {codeValid && <div className="flex justify-between text-sm text-emerald-700"><span>Referral – new customer ({REFERRAL_NEW_PERCENT}%)</span><span>−{fmt((subtotal * REFERRAL_NEW_PERCENT) / 100, currency)}</span></div>}
        {rewardOn && <div className="flex justify-between text-sm text-emerald-700"><span>Referral reward ({REFERRAL_REWARD_PERCENT}%)</span><span>−{fmt((subtotal * REFERRAL_REWARD_PERCENT) / 100, currency)}</span></div>}
        <label className="flex items-center justify-between gap-3 text-sm"><span>{refPercent > 0 ? "Extra discount" : "Discount"}</span>
          <input name="discount" value={discount} onChange={(e) => setDiscount(e.target.value)} type="number" min="0" step="0.01" className="input w-28 text-right" /></label>
        {taxRate > 0 && <div className="flex justify-between text-sm"><span>Tax ({taxRate}%)</span><span>{fmt(tax, currency)}</span></div>}
        <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-semibold"><span>Total</span><span>{fmt(total, currency)}</span></div>
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <div className="text-xs font-medium uppercase text-slate-500">Advance / payment now</div>
          <div className="flex gap-2">
            <input name="paidNow" value={paidNow} onChange={(e) => setPaidNow(e.target.value)} type="number" min="0" step="0.01" className="input" />
            <select name="method" className="input w-28">{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
          </div>
          <button type="button" onClick={() => setPaidNow(String(Math.round(total * 100) / 100))} className="text-xs text-brand-700 hover:underline">Paid in full</button>
        </div>
        {selected?.isNew && !!codeTyped && !codeValid && !checking && <p className="text-xs text-amber-700">Apply or clear the referral code before creating the order.</p>}
        {state.error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</p>}
        <button className="btn-primary w-full py-2.5" disabled={pending || checking || !customerId || lines.length === 0 || (!!selected?.isNew && !!codeTyped && !codeValid)}>{pending ? "Creating…" : "Create order"}</button>
      </aside>
    </form>
  );
}
