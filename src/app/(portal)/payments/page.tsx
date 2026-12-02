import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { currentPeriod, fmtDateTime, money, orderCode, periodLabel, periodRange } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/constants";
import { Empty, PageHeader, Stat } from "@/components/ui";

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ month?: string; method?: string }> }) {
  await requireAdmin();
  const { month, method } = await searchParams;
  const period = month && /^\d{4}-\d{2}$/.test(month) ? month : currentPeriod();
  const { start, end } = periodRange(period);
  const { currency } = await getSettings();

  const [payments, outstanding] = await Promise.all([
    prisma.payment.findMany({
      where: { paidAt: { gte: start, lt: end }, ...(method ? { method } : {}) },
      orderBy: { paidAt: "desc" },
      include: { order: { select: { id: true, number: true, customer: { select: { name: true } } } } },
    }),
    prisma.order.findMany({ where: { status: { not: "CANCELLED" } }, select: { total: true, payments: { select: { amount: true } } } }),
  ]);
  const total = payments.reduce((a, p) => a + p.amount, 0);
  const byMethod = PAYMENT_METHODS.map((m) => ({ m, amt: payments.filter((p) => p.method === m).reduce((a, p) => a + p.amount, 0) }));
  const receivable = outstanding.reduce((a, o) => a + Math.max(0, o.total - o.payments.reduce((x, p) => x + p.amount, 0)), 0);

  return (
    <>
      <PageHeader title="Payments received" subtitle={periodLabel(period)}
        actions={<form className="flex flex-wrap gap-2">
          <input type="month" name="month" defaultValue={period} className="input min-w-0 flex-1" />
          <select name="method" defaultValue={method ?? ""} className="input min-w-0 flex-1"><option value="">All methods</option>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
          <button className="btn-secondary">Go</button>
        </form>} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        <Stat label="Collected" value={money(total, currency)} tone="good" />
        {byMethod.map(({ m, amt }) => <Stat key={m} label={m} value={money(amt, currency)} />)}
        <Stat label="Outstanding (all time)" value={money(receivable, currency)} tone="bad" href="/orders?status=ALL&unpaid=1" />
      </div>
      <div className="card overflow-x-auto p-0">
        {payments.length === 0 ? <div className="p-5"><Empty>No payments in this period.</Empty></div> : (
          <table className="table table-stack">
            <thead><tr><th>Date</th><th>Order</th><th>Customer</th><th>Method</th><th>Reference</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td data-label="Date">{fmtDateTime(p.paidAt)}</td>
                  <td data-label="Order"><Link href={`/orders/${p.order.id}`} className="text-brand-700 hover:underline">{orderCode(p.order.number)}</Link></td>
                  <td data-label="Customer">{p.order.customer.name}</td>
                  <td data-label="Method"><span className="badge bg-slate-100">{p.method}</span></td>
                  <td data-label="Reference" className="text-slate-500">{p.reference}</td>
                  <td data-label="Amount" className="text-right font-medium">{money(p.amount, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
