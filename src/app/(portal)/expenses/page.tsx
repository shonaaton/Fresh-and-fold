import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { currentPeriod, fmtDate, money, periodLabel, periodRange, toDateInput } from "@/lib/format";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import { Empty, PageHeader, Stat } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { createExpense, deleteExpense } from "./actions";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireAdmin();
  const { month } = await searchParams;
  const period = month && /^\d{4}-\d{2}$/.test(month) ? month : currentPeriod();
  const { start, end } = periodRange(period);
  const { currency } = await getSettings();

  const [expenses, payroll] = await Promise.all([
    prisma.expense.findMany({ where: { date: { gte: start, lt: end } }, orderBy: { date: "desc" } }),
    prisma.payrollRecord.aggregate({ where: { status: "PAID", paidAt: { gte: start, lt: end } }, _sum: { netPay: true } }),
  ]);
  const total = expenses.reduce((a, e) => a + e.amount, 0);
  const byCat = Object.entries(expenses.reduce<Record<string, number>>((a, e) => ({ ...a, [e.category]: (a[e.category] ?? 0) + e.amount }), {})).sort((a, b) => b[1] - a[1]);
  const salaries = payroll._sum.netPay ?? 0;

  return (
    <>
      <PageHeader title="Expenses" subtitle={periodLabel(period)}
        actions={<form className="flex gap-2"><input type="month" name="month" defaultValue={period} className="input min-w-0 flex-1" /><button className="btn-secondary">Go</button></form>} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Operating expenses" value={money(total, currency)} hint={`${expenses.length} entries`} />
        <Stat label="Salaries paid" value={money(salaries, currency)} hint="From Staff & Payroll" />
        <div className="col-span-2 sm:col-span-1"><Stat label="Total outflow" value={money(total + salaries, currency)} tone="bad" /></div>
      </div>

      <form action={createExpense} className="card mb-6 grid grid-cols-2 items-end gap-3 lg:grid-cols-[140px_1fr_2fr_120px_110px_auto]">
        <label><span className="label">Date</span><input name="date" type="date" defaultValue={toDateInput(new Date())} className="input" /></label>
        <label><span className="label">Category</span><select name="category" className="input">{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="col-span-2 lg:col-span-1"><span className="label">Description</span><input name="description" required className="input" placeholder="e.g. Washing machine repair" /></label>
        <label><span className="label">Amount</span><input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required className="input" /></label>
        <label><span className="label">Paid by</span><select name="method" className="input">{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></label>
        <div className="col-span-2 lg:col-span-1"><SubmitButton className="btn-primary w-full">Add expense</SubmitButton></div>
      </form>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-x-auto p-0 lg:col-span-2">
          {expenses.length === 0 ? <div className="p-5"><Empty>No expenses recorded for this month.</Empty></div> : (
            <table className="table table-stack">
              <thead><tr><th>Description</th><th>Date</th><th>Category</th><th>Method</th><th className="text-right">Amount</th><th></th></tr></thead>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id}>
                    <td className="font-medium">{e.description}</td><td data-label="Date">{fmtDate(e.date)}</td><td data-label="Category"><span className="badge bg-slate-100">{e.category}</span></td><td data-label="Paid by">{e.method}</td>
                    <td data-label="Amount" className="text-right font-medium">{money(e.amount, currency)}</td>
                    <td className="sm:w-10"><form action={deleteExpense.bind(null, e.id)} className="text-right"><SubmitButton className="text-sm text-slate-400 hover:text-rose-600" confirm="Delete this expense?"><span className="sm:hidden">Delete </span>×</SubmitButton></form></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">By category</h2>
          {byCat.length === 0 ? <p className="text-sm text-slate-500">Nothing yet.</p> : byCat.map(([cat, amt]) => (
            <div key={cat} className="mb-3">
              <div className="mb-1 flex justify-between text-sm"><span>{cat}</span><span className="font-medium">{money(amt, currency)}</span></div>
              <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-rose-400" style={{ width: `${(amt / total) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
