import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { currentPeriod, money, periodLabel, periodRange } from "@/lib/format";
import { lastNPeriods, monthlySummary, periodsBetween, serviceBreakdown, topCustomers } from "@/lib/analytics";
import { GroupedBarChart, HBars } from "@/components/Charts";
import { PageHeader, Stat } from "@/components/ui";

const valid = (p?: string) => !!p && /^\d{4}-\d{2}$/.test(p);

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const def = lastNPeriods(12);
  let from = valid(sp.from) ? sp.from! : def[0];
  let to = valid(sp.to) ? sp.to! : currentPeriod();
  if (from > to) [from, to] = [to, from];
  const periods = periodsBetween(from, to);
  const start = periodRange(from).start;
  const end = periodRange(to).end;
  const { currency } = await getSettings();

  const [months, services, customers] = await Promise.all([monthlySummary(periods), serviceBreakdown(start, end, 10), topCustomers(start, end, 10)]);
  const t = months.reduce((a, m) => ({
    orders: a.orders + m.orders, billed: a.billed + m.billed, collected: a.collected + m.collected,
    expenses: a.expenses + m.expenses, salaries: a.salaries + m.salaries, profit: a.profit + m.profit,
  }), { orders: 0, billed: 0, collected: 0, expenses: 0, salaries: 0, profit: 0 });
  const margin = t.collected > 0 ? (t.profit / t.collected) * 100 : 0;

  return (
    <>
      <PageHeader title="Reports" subtitle={`${periodLabel(from)} – ${periodLabel(to)}`}
        actions={<form className="flex flex-wrap items-center gap-2">
          <input type="month" name="from" defaultValue={from} className="input" /><span className="text-slate-400">to</span>
          <input type="month" name="to" defaultValue={to} className="input" />
          <button className="btn-secondary">Apply</button>
          <Link href={`/reports/export?from=${from}&to=${to}`} className="btn-secondary" prefetch={false}>⬇ CSV</Link>
        </form>} />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-6">
        <Stat label="Orders" value={t.orders.toLocaleString("en-IN")} />
        <Stat label="Billed" value={money(t.billed, currency)} />
        <Stat label="Collected" value={money(t.collected, currency)} tone="good" />
        <Stat label="Expenses" value={money(t.expenses, currency)} />
        <Stat label="Salaries" value={money(t.salaries, currency)} />
        <Stat label="Net profit" value={money(t.profit, currency)} tone={t.profit >= 0 ? "good" : "bad"} hint={`${margin.toFixed(1)}% margin`} />
      </div>

      <div className="card mb-6">
        <h2 className="mb-3 font-semibold">Revenue vs costs</h2>
        <GroupedBarChart currency={currency} labels={months.map((m) => m.label)} series={[
          { name: "Collected", color: "#1d8fe0", values: months.map((m) => m.collected) },
          { name: "Expenses + salaries", color: "#fb7185", values: months.map((m) => m.expenses + m.salaries) },
          { name: "Profit", color: "#10b981", values: months.map((m) => m.profit) },
        ]} />
      </div>

      <div className="card mb-6 overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Month</th><th className="text-right">Orders</th><th className="text-right">Avg order</th><th className="text-right">Billed</th><th className="text-right">Collected</th><th className="text-right">Expenses</th><th className="text-right">Salaries</th><th className="text-right">Net profit</th></tr></thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.period}>
                <td>{periodLabel(m.period)}</td><td className="text-right">{m.orders}</td>
                <td className="text-right">{money(m.orders ? m.billed / m.orders : 0, currency)}</td>
                <td className="text-right">{money(m.billed, currency)}</td><td className="text-right">{money(m.collected, currency)}</td>
                <td className="text-right">{money(m.expenses, currency)}</td><td className="text-right">{money(m.salaries, currency)}</td>
                <td className={`text-right font-medium ${m.profit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{money(m.profit, currency)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="font-semibold">
            <tr><td className="px-3 py-2">Total</td><td className="px-3 py-2 text-right">{t.orders}</td><td className="px-3 py-2 text-right">{money(t.orders ? t.billed / t.orders : 0, currency)}</td>
              <td className="px-3 py-2 text-right">{money(t.billed, currency)}</td><td className="px-3 py-2 text-right">{money(t.collected, currency)}</td>
              <td className="px-3 py-2 text-right">{money(t.expenses, currency)}</td><td className="px-3 py-2 text-right">{money(t.salaries, currency)}</td>
              <td className="px-3 py-2 text-right">{money(t.profit, currency)}</td></tr>
          </tfoot>
        </table>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card"><h2 className="mb-3 font-semibold">Revenue by service</h2>
          <HBars currency={currency} rows={services.map((s) => ({ name: s.name, value: s.amount, hint: `× ${s.quantity}` }))} /></div>
        <div className="card"><h2 className="mb-3 font-semibold">Top customers</h2>
          <HBars currency={currency} color="#8b5cf6" rows={customers.map((c) => ({ name: c.name, value: c.total, hint: `${c.orders} orders` }))} /></div>
      </div>
      <p className="mt-4 text-xs text-slate-500">Profit is on a cash basis: payments collected minus expenses and salaries paid in each month. &quot;Billed&quot; is the value of orders received.</p>
    </>
  );
}
