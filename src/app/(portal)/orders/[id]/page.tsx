import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { fmtDate, fmtDateTime, money, orderCode, toDateInput } from "@/lib/format";
import { INTAKE_LABEL, PAYMENT_METHODS, RETURN_LABEL, actionLabel, nextStatus, orderFlow, statusLabel } from "@/lib/constants";
import { PageHeader, StatusBadge } from "@/components/ui";
import LocalDateTimeInput from "@/components/LocalDateTimeInput";
import SubmitButton from "@/components/SubmitButton";
import { addPayment, deletePayment, updateOrderMeta, updateStatus } from "../actions";

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const { created } = await searchParams;
  const [order, { currency }, user] = await Promise.all([
    prisma.order.findUnique({ where: { id }, include: { customer: true, items: true, payments: { orderBy: { paidAt: "asc" } }, rewardEarned: { include: { customer: { select: { id: true, name: true } } } }, rewardUsed: true } }),
    getSettings(),
    getUser(),
  ]);
  if (!order) notFound();
  const isAdmin = user?.role === "ADMIN";
  const paid = order.payments.reduce((a, p) => a + p.amount, 0);
  const due = Math.max(0, order.total - paid);
  const cancelled = order.status === "CANCELLED";
  const flow = orderFlow(order);
  const step = flow.indexOf(order.status);
  const next = nextStatus(order.status, order);
  const prev = step > 0 ? flow[step - 1] : null;
  const home = order.intake === "PICKUP" || order.returnMode === "DELIVERY";

  return (
    <>
      <PageHeader
        title={`Order ${orderCode(order.number)}`}
        subtitle={`Received ${fmtDateTime(order.receivedAt)}${order.express ? " · EXPRESS" : ""}`}
        actions={<>
          <Link href={`/receipt/${order.id}`} target="_blank" className="btn-secondary">🖨 Print receipt</Link>
          <Link href={`/receipt/${order.id}/tags`} target="_blank" className="btn-secondary">🏷 Garment tags</Link>
          <Link href="/orders/new" className="btn-primary">+ New order</Link>
        </>}
      />
      {created && <p className="mb-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800">Order created. Print the receipt and tag the garments with <b>{orderCode(order.number)}</b>.</p>}

      <div className="card mb-6">
        {cancelled ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3"><span className="text-sm text-slate-500">Status</span><StatusBadge status={order.status} /></div>
            {isAdmin && (
              <form action={updateStatus.bind(null, order.id)}>
                <input type="hidden" name="status" value={flow[0]} />
                <SubmitButton className="btn-secondary btn-sm">Re-open order</SubmitButton>
              </form>
            )}
          </div>
        ) : (
          <>
            {/* Progress: where the order is now */}
            <ol className="flex flex-wrap items-center gap-y-2 text-sm">
              {flow.map((s, i) => (
                <li key={s} className="flex items-center">
                  <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 ${i === step ? "bg-brand-600 font-semibold text-white" : i < step ? "text-emerald-700" : "text-slate-400"}`}>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${i === step ? "bg-white text-brand-700" : i < step ? "bg-emerald-100" : "border border-slate-300"}`}>{i < step ? "✓" : i + 1}</span>
                    {statusLabel(s, order)}
                  </span>
                  {i < flow.length - 1 && <span className={`mx-1 h-px w-5 ${i < step ? "bg-emerald-400" : "bg-slate-300"}`} />}
                </li>
              ))}
            </ol>

            {/* Actions: one clear next step, plus undo */}
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
              {next ? (
                <form action={updateStatus.bind(null, order.id)}>
                  <input type="hidden" name="status" value={next} />
                  <SubmitButton className="btn-primary px-5 py-2.5">{actionLabel(next, order)} →</SubmitButton>
                </form>
              ) : (
                <span className="text-sm font-medium text-emerald-700">✓ Order complete{order.deliveredAt ? ` (${fmtDate(order.deliveredAt)})` : ""}</span>
              )}
              {prev && (
                <form action={updateStatus.bind(null, order.id)}>
                  <input type="hidden" name="status" value={prev} />
                  <SubmitButton className="text-sm text-slate-500 hover:text-slate-800 hover:underline">↩ Undo: back to &ldquo;{statusLabel(prev, order)}&rdquo;</SubmitButton>
                </form>
              )}
              {isAdmin && order.status !== "DELIVERED" && (
                <form action={updateStatus.bind(null, order.id)} className="ml-auto">
                  <input type="hidden" name="status" value="CANCELLED" />
                  <SubmitButton className="btn-danger w-full sm:btn-sm sm:w-auto" confirm="Cancel this order? It will be excluded from revenue.">Cancel order</SubmitButton>
                </form>
              )}
            </div>
          </>
        )}
        {(order.status === "READY" || order.status === "OUT_FOR_DELIVERY") && due > 0.009 && <p className="mt-3 text-sm text-amber-700">⚠ Collect {money(due, currency)} before handing over.</p>}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card overflow-x-auto">
            <h2 className="mb-3 font-semibold">Items</h2>
            <table className="table table-stack">
              <thead><tr><th>Description</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {order.items.map((i) => (
                  <tr key={i.id}><td className="font-medium">{i.description}</td><td data-label="Qty" className="text-right">{i.quantity}</td><td data-label="Rate" className="text-right">{money(i.unitPrice, currency)}</td><td data-label="Amount" className="text-right">{money(i.amount, currency)}</td></tr>
                ))}
              </tbody>
              <tfoot className="text-sm">
                <tr><td colSpan={3} className="px-3 py-1.5 text-right text-slate-500">Subtotal</td><td className="px-3 py-1.5 text-right">{money(order.subtotal, currency)}</td></tr>
                {order.referralDiscount > 0 && <tr><td colSpan={3} className="px-3 py-1.5 text-right text-emerald-700">Referral discount{order.referralCode ? ` (code ${order.referralCode})` : ""}</td><td className="px-3 py-1.5 text-right text-emerald-700">−{money(order.referralDiscount, currency)}</td></tr>}
                {order.discount - order.referralDiscount > 0.009 && <tr><td colSpan={3} className="px-3 py-1.5 text-right text-slate-500">Discount</td><td className="px-3 py-1.5 text-right">−{money(order.discount - order.referralDiscount, currency)}</td></tr>}
                {order.tax > 0 && <tr><td colSpan={3} className="px-3 py-1.5 text-right text-slate-500">Tax</td><td className="px-3 py-1.5 text-right">{money(order.tax, currency)}</td></tr>}
                <tr className="text-base font-semibold"><td colSpan={3} className="px-3 py-2 text-right">Total</td><td className="px-3 py-2 text-right">{money(order.total, currency)}</td></tr>
              </tfoot>
            </table>
          </div>

          <div className="card">
            <h2 className="mb-3 font-semibold">Payments</h2>
            {order.payments.length === 0 ? <p className="mb-3 text-sm text-slate-500">No payments yet.</p> : (
              <table className="table table-stack mb-4">
                <tbody>
                  {order.payments.map((p) => (
                    <tr key={p.id}>
                      <td data-label="Date">{fmtDateTime(p.paidAt)}</td><td data-label="Method"><span className="badge bg-slate-100">{p.method}</span></td><td data-label="Reference" className="text-slate-500">{p.reference}</td>
                      <td data-label="Amount" className="text-right font-medium">{money(p.amount, currency)}</td>
                      {isAdmin && <td className="sm:w-10"><form action={deletePayment.bind(null, order.id, p.id)} className="text-right"><SubmitButton className="text-sm text-slate-400 hover:text-rose-600" confirm="Delete this payment record?"><span className="sm:hidden">Delete </span>×</SubmitButton></form></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="mb-3 flex flex-wrap justify-between gap-2 text-sm"><span>Paid {money(paid, currency)} of {money(order.total, currency)}</span>
              <span className={due > 0.009 ? "font-semibold text-rose-700" : "font-semibold text-emerald-700"}>{due > 0.009 ? `Due ${money(due, currency)}` : "Fully paid ✓"}</span></div>
            {due > 0.009 && !cancelled && (
              <form action={addPayment.bind(null, order.id)} className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_120px_1fr_auto]">
                <input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" max={due} defaultValue={Math.round(due * 100) / 100} className="input" required />
                <select name="method" className="input">{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
                <input name="reference" placeholder="Ref / UPI txn id (optional)" className="input" />
                <SubmitButton>Record payment</SubmitButton>
              </form>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card">
            <h2 className="mb-2 font-semibold">Customer</h2>
            <Link href={`/customers/${order.customer.id}`} className="font-medium text-brand-700 hover:underline">{order.customer.name}</Link>
            <div className="text-sm text-slate-600">{order.customer.phone}</div>
            {!home && order.customer.address && <div className="text-sm text-slate-600">{order.customer.address}</div>}
            <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-sm">
              <div><span className="text-slate-500">In:</span> {order.intake === "PICKUP" ? "🏠 " : "🏪 "}{INTAKE_LABEL[order.intake]}{order.pickupAt ? ` · ${fmtDateTime(order.pickupAt)}` : ""}</div>
              <div><span className="text-slate-500">Back:</span> {order.returnMode === "DELIVERY" ? "🚚 " : "🏪 "}{RETURN_LABEL[order.returnMode]}</div>
              {home && order.address && <div className="mt-1 font-medium">📍 {order.address}</div>}
            </div>
            {order.customer.notes && <div className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-800">{order.customer.notes}</div>}
            {order.rewardEarned && (
              <div className="mt-2 rounded bg-emerald-50 p-2 text-xs text-emerald-800">
                Used the referral code of <Link className="font-medium hover:underline" href={`/customers/${order.rewardEarned.customer.id}`}>{order.rewardEarned.customer.name}</Link>, who has earned {order.rewardEarned.percent}% off a future order{order.rewardEarned.status === "USED" ? " (already used)" : ""}.
              </div>
            )}
            {order.rewardUsed && <div className="mt-2 rounded bg-emerald-50 p-2 text-xs text-emerald-800">{order.rewardUsed.percent}% referral reward applied to this order.</div>}
          </div>
          <form action={updateOrderMeta.bind(null, order.id)} className="card space-y-3">
            <h2 className="font-semibold">Order details</h2>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="label">Comes in</span>
                <select name="intake" defaultValue={order.intake} className="input">{Object.entries(INTAKE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label className="block"><span className="label">Goes back</span>
                <select name="returnMode" defaultValue={order.returnMode} className="input">{Object.entries(RETURN_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            </div>
            <label className="block"><span className="label">Pickup / delivery address</span><input name="address" defaultValue={order.address ?? order.customer.address ?? ""} className="input" /></label>
            <label className="block"><span className="label">Pickup time</span><LocalDateTimeInput name="pickupAt" defaultValue={order.pickupAt?.toISOString() ?? ""} /></label>
            <label className="block"><span className="label">Due date</span><input name="dueAt" type="date" defaultValue={toDateInput(order.dueAt)} className="input" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="express" defaultChecked={order.express} /> Express</label>
            <label className="block"><span className="label">Notes</span><textarea name="notes" rows={3} defaultValue={order.notes ?? ""} className="input" /></label>
            {order.deliveredAt && <p className="text-sm text-slate-500">Delivered {fmtDate(order.deliveredAt)}</p>}
            <SubmitButton className="btn-secondary">Save details</SubmitButton>
          </form>
        </div>
      </div>
    </>
  );
}
