import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { currentPeriod, fmtDate, money, periodLabel, toDateInput } from "@/lib/format";
import { PageHeader, Stat } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { createStaff, deletePayroll, generatePayroll, undoPayroll, updatePayroll, updateStaff } from "./actions";

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ month?: string; edit?: string }> }) {
  await requireAdmin();
  const { month, edit } = await searchParams;
  const period = month && /^\d{4}-\d{2}$/.test(month) ? month : currentPeriod();
  const [staff, payroll, { currency }] = await Promise.all([
    prisma.staff.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] }),
    prisma.payrollRecord.findMany({ where: { period }, include: { staff: true }, orderBy: { staff: { name: "asc" } } }),
    getSettings(),
  ]);
  const active = staff.filter((s) => s.active);
  const monthly = active.reduce((a, s) => a + s.salary, 0);
  const paid = payroll.filter((p) => p.status === "PAID").reduce((a, p) => a + p.netPay, 0);
  const pending = payroll.filter((p) => p.status === "PENDING").reduce((a, p) => a + p.netPay, 0);
  const missing = active.filter((s) => !payroll.some((p) => p.staffId === s.id)).length;

  return (
    <>
      <PageHeader title="Staff & payroll" />
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Stat label="Active staff" value={String(active.length)} />
        <Stat label="Monthly salary bill" value={money(monthly, currency)} />
        <Stat label={`Paid · ${periodLabel(period)}`} value={money(paid, currency)} tone="good" />
        <Stat label={`Pending · ${periodLabel(period)}`} value={money(pending, currency)} tone={pending ? "warn" : "default"} />
      </div>

      <section className="card mb-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Payroll — {periodLabel(period)}</h2>
          <div className="flex flex-wrap gap-2">
            <form className="flex gap-2"><input type="month" name="month" defaultValue={period} className="input" /><button className="btn-secondary">Go</button></form>
            {missing > 0 && <form action={generatePayroll.bind(null, period)}><SubmitButton>Generate payroll ({missing})</SubmitButton></form>}
          </div>
        </div>
        {payroll.length === 0 ? (
          <p className="text-sm text-slate-500">No payroll for this month yet. Click <b>Generate payroll</b> to create entries for all active staff.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="grid min-w-[760px] grid-cols-[1.5fr_1fr_1fr_1fr_1fr_1.4fr] gap-2 border-b border-slate-200 pb-2 text-xs font-semibold uppercase text-slate-500">
              <span>Staff</span><span>Base</span><span>Bonus</span><span>Deductions</span><span>Net pay</span><span></span>
            </div>
            {payroll.map((p) => p.status === "PAID" ? (
              <div key={p.id} className="grid min-w-[760px] grid-cols-[1.5fr_1fr_1fr_1fr_1fr_1.4fr] items-center gap-2 border-b border-slate-100 py-2 text-sm">
                <span className="font-medium">{p.staff.name}</span><span>{money(p.baseSalary, currency)}</span><span>{money(p.bonus, currency)}</span><span>{money(p.deductions, currency)}</span>
                <span className="font-semibold">{money(p.netPay, currency)}</span>
                <span className="flex items-center gap-2"><span className="badge bg-emerald-100 text-emerald-800">Paid {fmtDate(p.paidAt)}</span>
                  <form action={undoPayroll.bind(null, p.id)}><SubmitButton className="text-xs text-slate-500 hover:underline" confirm="Mark this salary as unpaid again?">undo</SubmitButton></form></span>
              </div>
            ) : (
              <form key={p.id} action={updatePayroll.bind(null, p.id)} className="grid min-w-[760px] grid-cols-[1.5fr_1fr_1fr_1fr_1fr_1.4fr] items-center gap-2 border-b border-slate-100 py-2 text-sm">
                <span className="font-medium">{p.staff.name}<span className="block text-xs font-normal text-slate-500">{p.staff.position}</span></span>
                <input name="baseSalary" type="number" step="0.01" min="0" defaultValue={p.baseSalary} className="input" />
                <input name="bonus" type="number" step="0.01" min="0" defaultValue={p.bonus} className="input" />
                <input name="deductions" type="number" step="0.01" min="0" defaultValue={p.deductions} className="input" />
                <span className="font-semibold">{money(p.netPay, currency)}</span>
                <span className="flex gap-1">
                  <button name="intent" value="save" className="btn-secondary btn-sm">Save</button>
                  <button name="intent" value="pay" className="btn-primary btn-sm">Mark paid</button>
                  <button formAction={deletePayroll.bind(null, p.id)} className="btn-sm text-slate-400 hover:text-rose-600" title="Remove">×</button>
                </span>
              </form>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">Team</h2>
        <form action={createStaff} className="mb-5 grid items-end gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto]">
          <label><span className="label">Name</span><input name="name" required className="input" /></label>
          <label><span className="label">Position</span><input name="position" required list="positions" className="input" /></label>
          <label><span className="label">Phone</span><input name="phone" className="input" /></label>
          <label><span className="label">Monthly salary</span><input name="salary" type="number" min="0" step="0.01" required className="input" /></label>
          <label><span className="label">Joined</span><input name="joinedAt" type="date" defaultValue={toDateInput(new Date())} className="input" /></label>
          <SubmitButton>Add staff</SubmitButton>
          <datalist id="positions"><option>Washer</option><option>Ironing</option><option>Dry Cleaning</option><option>Counter</option><option>Delivery</option><option>Manager</option></datalist>
        </form>
        <div className="overflow-x-auto">
          <table className="table">
            <thead><tr><th>Name</th><th>Position</th><th>Phone</th><th>Joined</th><th className="text-right">Salary</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {staff.map((s) => edit === s.id ? (
                <tr key={s.id}><td colSpan={7}>
                  <form action={updateStaff.bind(null, s.id)} className="grid items-end gap-2 sm:grid-cols-[1.5fr_1fr_1fr_1fr_auto_auto]">
                    <input name="name" defaultValue={s.name} className="input" />
                    <input name="position" defaultValue={s.position} className="input" />
                    <input name="phone" defaultValue={s.phone ?? ""} className="input" />
                    <input name="salary" type="number" step="0.01" defaultValue={s.salary} className="input" />
                    <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={s.active} /> Active</label>
                    <div className="flex gap-1"><SubmitButton className="btn-primary btn-sm">Save</SubmitButton><a href={`/staff?month=${period}`} className="btn-secondary btn-sm">Close</a></div>
                  </form>
                </td></tr>
              ) : (
                <tr key={s.id} className={s.active ? "" : "opacity-50"}>
                  <td className="font-medium">{s.name}</td><td>{s.position}</td><td>{s.phone}</td><td>{fmtDate(s.joinedAt)}</td>
                  <td className="text-right">{money(s.salary, currency)}</td>
                  <td>{s.active ? <span className="badge bg-emerald-100 text-emerald-800">Active</span> : <span className="badge bg-slate-200">Inactive</span>}</td>
                  <td><a href={`/staff?month=${period}&edit=${s.id}`} className="text-xs text-brand-700 hover:underline">Edit</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
