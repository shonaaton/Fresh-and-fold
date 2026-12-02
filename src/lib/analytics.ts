import { Prisma } from "@prisma/client";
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

  // Months are counted in the server's time zone, the same as currentPeriod() and periodRange().
  // Timestamps are stored as UTC, so convert UTC -> local before taking the "YYYY-MM".
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const month = (col: string) => Prisma.raw(`to_char((${col} AT TIME ZONE 'UTC') AT TIME ZONE '${tz.replace(/'/g, "")}', 'YYYY-MM')`);
  type Sum = { period: string; n: number; amount: number };

  const [orders, payments, expenses, payroll] = await Promise.all([
    prisma.$queryRaw<Sum[]>`
      SELECT ${month('"receivedAt"')} AS period, COUNT(*)::int AS n, SUM("total")::float8 AS amount
      FROM "Order" WHERE "receivedAt" >= ${start} AND "receivedAt" < ${end} AND "status" <> 'CANCELLED'
      GROUP BY 1`,
    prisma.$queryRaw<Sum[]>`
      SELECT ${month('p."paidAt"')} AS period, COUNT(*)::int AS n, SUM(p."amount")::float8 AS amount
      FROM "Payment" p JOIN "Order" o ON o."id" = p."orderId"
      WHERE p."paidAt" >= ${start} AND p."paidAt" < ${end} AND o."status" <> 'CANCELLED'
      GROUP BY 1`,
    prisma.$queryRaw<Sum[]>`
      SELECT ${month('"date"')} AS period, COUNT(*)::int AS n, SUM("amount")::float8 AS amount
      FROM "Expense" WHERE "date" >= ${start} AND "date" < ${end}
      GROUP BY 1`,
    prisma.$queryRaw<Sum[]>`
      SELECT ${month('"paidAt"')} AS period, COUNT(*)::int AS n, SUM("netPay")::float8 AS amount
      FROM "PayrollRecord" WHERE "status" = 'PAID' AND "paidAt" >= ${start} AND "paidAt" < ${end}
      GROUP BY 1`,
  ]);

  const rows = new Map<string, MonthRow>(
    periods.map((p) => [p, {
      period: p,
      label: periodRange(p).start.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
      orders: 0, billed: 0, collected: 0, expenses: 0, salaries: 0, profit: 0,
    }]),
  );
  for (const o of orders) { const r = rows.get(o.period); if (r) { r.orders = o.n; r.billed = o.amount; } }
  for (const p of payments) { const r = rows.get(p.period); if (r) r.collected = p.amount; }
  for (const e of expenses) { const r = rows.get(e.period); if (r) r.expenses = e.amount; }
  for (const s of payroll) { const r = rows.get(s.period); if (r) r.salaries = s.amount; }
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
