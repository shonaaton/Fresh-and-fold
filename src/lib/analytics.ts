import { prisma } from "./db";
import { currentPeriod, periodRange } from "./format";

export type MonthRow = {
  period: string;
  label: string;
  orders: number;
  billed: number; // value of orders received (excl. cancelled)
  collected: number; // payments received
  expenses: number; // operating expenses
  salaries: number; // payroll paid
  profit: number; // collected - expenses - salaries (cash basis)
};

export function periodsBetween(from: string, to: string) {
  const out: string[] = [];
  let { start } = periodRange(from);
  const { start: last } = periodRange(to);
  while (start <= last && out.length < 60) {
    out.push(currentPeriod(start));
    start = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  }
  return out;
}

export function lastNPeriods(n: number) {
  const d = new Date();
  const from = new Date(d.getFullYear(), d.getMonth() - (n - 1), 1);
  return periodsBetween(currentPeriod(from), currentPeriod(d));
}

/** Month-by-month figures for the given periods (cash basis for profit). */
export async function monthlySummary(periods: string[]): Promise<MonthRow[]> {
  if (periods.length === 0) return [];
  const start = periodRange(periods[0]).start;
  const end = periodRange(periods[periods.length - 1]).end;

  const [orders, payments, expenses, payroll] = await Promise.all([
    prisma.order.findMany({ where: { receivedAt: { gte: start, lt: end }, status: { not: "CANCELLED" } }, select: { receivedAt: true, total: true } }),
    prisma.payment.findMany({ where: { paidAt: { gte: start, lt: end }, order: { status: { not: "CANCELLED" } } }, select: { paidAt: true, amount: true } }),
    prisma.expense.findMany({ where: { date: { gte: start, lt: end } }, select: { date: true, amount: true } }),
    prisma.payrollRecord.findMany({ where: { status: "PAID", paidAt: { gte: start, lt: end } }, select: { paidAt: true, netPay: true } }),
  ]);

  const rows = new Map<string, MonthRow>(
    periods.map((p) => [p, {
      period: p,
      label: periodRange(p).start.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
      orders: 0, billed: 0, collected: 0, expenses: 0, salaries: 0, profit: 0,
    }]),
  );
  for (const o of orders) { const r = rows.get(currentPeriod(o.receivedAt)); if (r) { r.orders++; r.billed += o.total; } }
  for (const p of payments) { const r = rows.get(currentPeriod(p.paidAt)); if (r) r.collected += p.amount; }
  for (const e of expenses) { const r = rows.get(currentPeriod(e.date)); if (r) r.expenses += e.amount; }
  for (const s of payroll) { if (!s.paidAt) continue; const r = rows.get(currentPeriod(s.paidAt)); if (r) r.salaries += s.netPay; }
  for (const r of rows.values()) r.profit = r.collected - r.expenses - r.salaries;
  return [...rows.values()];
}

/** Revenue by service for orders received in [start, end). */
export async function serviceBreakdown(start: Date, end: Date, take = 8) {
  const items = await prisma.orderItem.groupBy({
    by: ["description"],
    where: { order: { receivedAt: { gte: start, lt: end }, status: { not: "CANCELLED" } } },
    _sum: { amount: true, quantity: true },
    orderBy: { _sum: { amount: "desc" } },
    take,
  });
  return items.map((i) => ({ name: i.description, amount: i._sum.amount ?? 0, quantity: i._sum.quantity ?? 0 }));
}

export async function topCustomers(start: Date, end: Date, take = 8) {
  const rows = await prisma.order.groupBy({
    by: ["customerId"],
    where: { receivedAt: { gte: start, lt: end }, status: { not: "CANCELLED" } },
    _sum: { total: true },
    _count: true,
    orderBy: { _sum: { total: "desc" } },
    take,
  });
  const customers = await prisma.customer.findMany({ where: { id: { in: rows.map((r) => r.customerId) } }, select: { id: true, name: true } });
  return rows.map((r) => ({ id: r.customerId, name: customers.find((c) => c.id === r.customerId)?.name ?? "—", total: r._sum.total ?? 0, orders: r._count }));
}

/** Total unpaid balance across non-cancelled orders, summed in the database (not by loading every order). */
export async function receivables() {
  const [row] = await prisma.$queryRaw<{ due: number | null }[]>`
    SELECT SUM(GREATEST(o."total" - COALESCE(p."paid", 0), 0))::float8 AS due
    FROM "Order" o
    LEFT JOIN (SELECT "orderId", SUM("amount") AS paid FROM "Payment" GROUP BY "orderId") p ON p."orderId" = o."id"
    WHERE o."status" <> 'CANCELLED'`;
  return row?.due ?? 0;
}
