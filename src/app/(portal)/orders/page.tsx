import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { fmtDate, money, orderCode } from "@/lib/format";
import { OPEN_STATUSES, ORDER_STATUSES, STATUS_LABEL, UNFINISHED_STATUSES, actionLabel, nextStatus } from "@/lib/constants";
import { Empty, ModeTags, PageHeader, StatusBadge } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { updateStatus } from "./actions";

const TABS = ["OPEN", ...ORDER_STATUSES, "ALL"] as const;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; unpaid?: string }> }) {
  const { status = "OPEN", q = "", unpaid } = await searchParams;
  const { currency } = await getSettings();

  const where: Prisma.OrderWhereInput = {};
  if (status === "OPEN") where.status = { in: OPEN_STATUSES };
  else if (status !== "ALL") where.status = status;
  if (q) {
    const n = Number(q.replace(/^FF-?/i, ""));
    where.OR = [{ customer: { name: { contains: q, mode: "insensitive" } } }, { customer: { phone: { contains: q } } }, ...(Number.isInteger(n) && n > 0 ? [{ number: n }] : [])];
  }

  const [orders, counts] = await Promise.all([
    prisma.order.findMany({ where, orderBy: { receivedAt: "desc" }, take: 300, include: { customer: true, payments: { select: { amount: true } }, _count: { select: { items: true } } } }),
    prisma.order.groupBy({ by: ["status"], _count: true }),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const tabCount = (t: string) => t === "ALL" ? counts.reduce((a, c) => a + c._count, 0) : t === "OPEN" ? OPEN_STATUSES.reduce((a, s) => a + count(s), 0) : count(t);

  const rows = orders
    .map((o) => ({ ...o, due: o.status === "CANCELLED" ? 0 : Math.max(0, o.total - o.payments.reduce((a, p) => a + p.amount, 0)) }))
    .filter((o) => !unpaid || o.due > 0.009);
  const now = new Date();

  return (
    <>
      <PageHeader title="Orders" actions={<Link href="/orders/new" className="btn-primary">+ New order</Link>} />
      <div className="-mx-3 mb-4 flex gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {TABS.filter((t) => !["PICKUP_SCHEDULED", "OUT_FOR_DELIVERY"].includes(t) || tabCount(t) > 0 || status === t).map((t) => (
          <Link key={t} href={`/orders?status=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${status === t ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
            {t === "OPEN" ? "Open" : t === "ALL" ? "All" : STATUS_LABEL[t]} <span className="opacity-70">{tabCount(t)}</span>
          </Link>
        ))}
      </div>
      <form className="mb-4 flex flex-wrap items-center gap-2">
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} type="search" placeholder="Order no., customer name or phone" className="input w-full sm:max-w-sm" />
        <label className="flex items-center gap-1.5 text-sm text-slate-600"><input type="checkbox" name="unpaid" value="1" defaultChecked={!!unpaid} /> Unpaid only</label>
        <button className="btn-secondary">Filter</button>
      </form>
      <div className="card overflow-x-auto p-0">
        {rows.length === 0 ? <div className="p-5"><Empty>No orders here.</Empty></div> : (
          <table className="table table-stack">
            <thead><tr><th>Order</th><th>Customer</th><th>Received</th><th>Due</th><th>Status</th><th className="text-right">Total</th><th className="text-right">Balance</th><th className="no-print">Next step</th></tr></thead>
            <tbody>
              {rows.map((o) => {
                const late = o.dueAt && o.dueAt < now && UNFINISHED_STATUSES.includes(o.status);
                const next = nextStatus(o.status, o);
                return (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/orders/${o.id}`} className="font-medium text-brand-700 hover:underline">{orderCode(o.number)}</Link>
                      {o.express && <span className="badge ml-1.5 bg-fuchsia-100 text-fuchsia-800">Express</span>}
                      <ModeTags order={o} />
                    </td>
                    <td data-label="Customer">{o.customer.name}<div className="text-xs text-slate-500">{o.customer.phone}</div></td>
                    <td data-label="Received">{fmtDate(o.receivedAt)}</td>
                    <td data-label="Due" className={late ? "font-medium text-rose-700" : ""}>{fmtDate(o.dueAt)}{late && " · late"}</td>
                    <td data-label="Status"><StatusBadge status={o.status} order={o} /></td>
                    <td data-label="Total" className="text-right">{money(o.total, currency)}</td>
                    <td data-label="Balance" className={`text-right ${o.due > 0.009 ? "font-medium text-rose-700" : "text-emerald-700"}`}>{o.due > 0.009 ? money(o.due, currency) : "Paid"}</td>
                    <td data-label="Next step" className="no-print">
                      {next && (
                        <form action={updateStatus.bind(null, o.id)}>
                          <input type="hidden" name="status" value={next} />
                          <SubmitButton className="whitespace-nowrap rounded-md border border-brand-500 px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50">{actionLabel(next, o)} →</SubmitButton>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
