import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { fmtDate, money, orderCode } from "@/lib/format";
import { lastNPeriods, monthlySummary, receivables, serviceBreakdown } from "@/lib/analytics";
import { OPEN_STATUSES, PAYMENT_METHODS, UNFINISHED_STATUSES } from "@/lib/constants";
import { GroupedBarChart, HBars } from "@/components/Charts";
import { PageHeader, Stat, StatusBadge } from "@/components/ui";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  const [user, { currency }] = await Promise.all([requireUser(), getSettings()]);
  const isAdmin = user.role === "ADMIN";

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getTime() + 86400000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [statusCounts, dueToday, late, lowStock, recent, todayOrders] = await Promise.all([
    prisma.order.groupBy({ by: ["status"], _count: true, where: { status: { in: OPEN_STATUSES } } }),
    prisma.order.count({ where: { status: { in: UNFINISHED_STATUSES }, dueAt: { gte: today, lt: tomorrow } } }),
    prisma.order.count({ where: { status: { in: UNFINISHED_STATUSES }, dueAt: { lt: today } } }),
    prisma.inventoryItem.findMany({ where: { quantity: { lte: prisma.inventoryItem.fields.reorderLevel } }, select: { name: true, quantity: true, unit: true }, orderBy: { name: "asc" } }),
    prisma.order.findMany({ orderBy: { receivedAt: "desc" }, take: 8, include: { customer: { select: { name: true } } } }),
    prisma.order.count({ where: { receivedAt: { gte: today, lt: tomorrow }, status: { not: "CANCELLED" } } }),
  ]);
  const c = (s: string) => statusCounts.find((x) => x.status === s)?._count ?? 0;

  let finance: null | {
    months: Awaited<ReturnType<typeof monthlySummary>>;
    todayCollected: number;
    outstanding: number;
    services: Awaited<ReturnType<typeof serviceBreakdown>>;
    methods: { name: string; value: number }[];
  } = null;
  if (isAdmin) {
    const [months, todayPay, outstanding, services, methodSplit] = await Promise.all([
      monthlySummary(lastNPeriods(6)),
      prisma.payment.aggregate({ where: { paidAt: { gte: today, lt: tomorrow } }, _sum: { amount: true } }),
      receivables(),
      serviceBreakdown(monthStart, tomorrow, 6),
      prisma.payment.groupBy({ by: ["method"], where: { paidAt: { gte: monthStart } }, _sum: { amount: true } }),
    ]);
    finance = {
      months,
      todayCollected: todayPay._sum.amount ?? 0,
      outstanding,
      services: services,
      methods: PAYMENT_METHODS.map((m) => ({ name: m, value: methodSplit.find((x) => x.method === m)?._sum.amount ?? 0 })),
    };
  }
  const thisMonth = finance?.months[finance.months.length - 1];
  const lastMonth = finance?.months[finance.months.length - 2];
  const growth = thisMonth && lastMonth && lastMonth.collected > 0 ? ((thisMonth.collected - lastMonth.collected) / lastMonth.collected) * 100 : null;

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(" ")[0]} 👋`} subtitle={now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        actions={<><Link href="/orders/new" className="btn-primary">+ New order</Link><Link href="/customers/new" className="btn-secondary">+ Customer</Link></>} />
      {denied && <p className="mb-4 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">That page is only available to admins.</p>}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-7">
        <Stat label="New orders today" value={String(todayOrders)} />
        <Stat label="Pickups to do" value={String(c("PICKUP_SCHEDULED"))} tone={c("PICKUP_SCHEDULED") ? "warn" : "default"} href="/orders?status=PICKUP_SCHEDULED" />
        <Stat label="In process" value={String(c("RECEIVED") + c("PROCESSING"))} href="/orders?status=OPEN" />
        <Stat label="Ready" value={String(c("READY"))} tone="good" href="/orders?status=READY" />
        <Stat label="Out for delivery" value={String(c("OUT_FOR_DELIVERY"))} href="/orders?status=OUT_FOR_DELIVERY" />
        <Stat label="Due today" value={String(dueToday)} tone={dueToday ? "warn" : "default"} />
        <div className="col-span-2 lg:col-span-1"><Stat label="Overdue" value={String(late)} tone={late ? "bad" : "default"} href="/orders?status=OPEN" /></div>
      </div>

      {finance && thisMonth && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            <Stat label="Collected today" value={money(finance.todayCollected, currency)} tone="good" />
            <Stat label="Collected this month" value={money(thisMonth.collected, currency)} hint={growth === null ? undefined : `${growth >= 0 ? "▲" : "▼"} ${Math.abs(growth).toFixed(0)}% vs last month`} href="/payments" />
            <Stat label="Expenses + salaries" value={money(thisMonth.expenses + thisMonth.salaries, currency)} href="/expenses" />
            <Stat label="Net profit (month)" value={money(thisMonth.profit, currency)} tone={thisMonth.profit >= 0 ? "good" : "bad"} href="/reports" />
            <div className="col-span-2 lg:col-span-1"><Stat label="Unpaid balances" value={money(finance.outstanding, currency)} tone={finance.outstanding ? "bad" : "default"} href="/orders?status=ALL&unpaid=1" /></div>
          </div>
          <div className="mb-6 grid gap-6 lg:grid-cols-3">
            <div className="card lg:col-span-2">
              <h2 className="mb-3 font-semibold">Last 6 months</h2>
              <GroupedBarChart currency={currency} labels={finance.months.map((m) => m.label)} series={[
                { name: "Collected", color: "#2e6a48", values: finance.months.map((m) => m.collected) },
                { name: "Expenses + salaries", color: "#c2655a", values: finance.months.map((m) => m.expenses + m.salaries) },
                { name: "Profit", color: "#c49a45", values: finance.months.map((m) => m.profit) },
              ]} />
            </div>
            <div className="card">
              <h2 className="mb-3 font-semibold">Top services this month</h2>
              <HBars currency={currency} rows={finance.services.map((s) => ({ name: s.name, value: s.amount }))} />
              <h2 className="mb-3 mt-6 font-semibold">Payment methods this month</h2>
              <HBars currency={currency} color="#a67f32" rows={finance.methods.filter((m) => m.value > 0)} />
            </div>
          </div>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-x-auto p-0 lg:col-span-2">
          <div className="flex items-center justify-between px-4 pb-1 pt-4 sm:px-5"><h2 className="font-semibold">Recent orders</h2><Link href="/orders?status=ALL" className="text-sm text-brand-700 hover:underline">View all →</Link></div>
          <table className="table table-stack">
            <tbody>
              {recent.map((o) => (
                <tr key={o.id}>
                  <td><Link href={`/orders/${o.id}`} className="font-medium text-brand-700 hover:underline">{orderCode(o.number)}</Link></td>
                  <td data-label="Customer">{o.customer.name}</td><td data-label="Received">{fmtDate(o.receivedAt)}</td><td data-label="Status"><StatusBadge status={o.status} order={o} /></td>
                  <td data-label="Total" className="text-right">{money(o.total, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Low stock</h2><Link href="/inventory" className="text-sm text-brand-700 hover:underline">Inventory →</Link></div>
          {lowStock.length === 0 ? <p className="text-sm text-emerald-700">Everything is stocked ✓</p> : (
            <ul className="space-y-2 text-sm">
              {lowStock.map((i) => <li key={i.name} className="flex justify-between rounded-lg bg-amber-50 px-3 py-2"><span>{i.name}</span><span className="font-medium text-amber-800">{i.quantity} {i.unit}</span></li>)}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
