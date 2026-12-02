import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { currentPeriod, fmtDate, money, periodLabel, rupees, toDateInput } from "@/lib/format";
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
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Active staff" value={String(active.length)} />
        <Stat label="Monthly salary bill" value={money(monthly, currency)} />
        <Stat label={`Paid · ${periodLabel(period)}`} value={money(paid, currency)} tone="good" />
        <Stat label={`Pending · ${periodLabel(period)}`} value={money(pending, currency)} tone={pending ? "warn" : "default"} />
      </div>

      <section className="card mb-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Payroll — {periodLabel(period)}</h2>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <form className="flex w-full gap-2 sm:w-auto"><input type="month" name="month" defaultValue={period} className="input min-w-0 flex-1" /><button className="btn-secondary">Go</button></form>
            {missing > 0 && <form action={generatePayroll.bind(null, period)}><SubmitButton>Generate payroll ({missing})</SubmitButton></form>}
          </div>
        </div>
        {payroll.length === 0 ? (
          <p className="text-sm text-slate-500">No payroll for this month yet. Click <b>Generate payroll</b> to create entries for all active staff.</p>
        ) : (
          <div>
            <div className="hidden grid-cols-[1.5fr_1fr_1fr_1fr_1fr_1.4fr] gap-2 border-b border-slate-200 pb-2 text-xs font-semibold uppercase text-slate-500 lg:grid">
              <span>Staff</span><span>Base</span><span>Bonus</span><span>Deductions</span><span>Net pay</span><span></span>
            </div>
            {payroll.map((p) => p.status === "PAID" ? (
              <div key={p.id} className="grid grid-cols-3 items-center gap-2 border-b border-slate-100 py-3 text-sm lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_1.4fr] lg:py-2">
                <span className="col-span-3 font-medium lg:col-span-1">{p.staff.name}</span>
                <span><span className="label lg:hidden">Base</span>{money(p.baseSalary, currency)}</span><span><span className="label lg:hidden">Bonus</span>{money(p.bonus, currency)}</span><span><span className="label lg:hidden">Deductions</span>{money(p.deductions, currency)}</span>
                <span className="font-semibold"><span className="label lg:hidden">Net pay</span>{money(p.netPay, currency)}</span>
                <span className="col-span-2 flex items-center justify-end gap-2 lg:col-span-1 lg:justify-start"><span className="badge bg-emerald-100 text-emerald-800">Paid {fmtDate(p.paidAt)}</span>
                  <form action={undoPayroll.bind(null, p.id)}><SubmitButton className="text-xs text-slate-500 hover:underline" confirm="Mark this salary as unpaid again?">undo</SubmitButton></form></span>
              </div>
            ) : (
              <form key={p.id} action={updatePayroll.bind(null, p.id)} className="grid grid-cols-3 items-end gap-2 border-b border-slate-100 py-3 text-sm lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_1.4fr] lg:items-center lg:py-2">
                <span className="col-span-3 font-medium lg:col-span-1">{p.staff.name}<span className="block text-xs font-normal text-slate-500">{p.staff.position}</span></span>
                <label><span className="label lg:hidden">Base</span><input name="baseSalary" type="number" inputMode="decimal" step="0.01" min="0" defaultValue={rupees(p.baseSalary)} className="input" /></label>
                <label><span className="label lg:hidden">Bonus</span><input name="bonus" type="number" inputMode="decimal" step="0.01" min="0" defaultValue={rupees(p.bonus)} className="input" /></label>
                <label><span className="label lg:hidden">Deductions</span><input name="deductions" type="number" inputMode="decimal" step="0.01" min="0" defaultValue={rupees(p.deductions)} className="input" /></label>
                <span className="col-span-3 flex justify-between font-semibold lg:col-span-1 lg:block"><span className="text-slate-500 lg:hidden">Net pay</span>{money(p.netPay, currency)}</span>
                <span className="col-span-3 flex gap-2 lg:col-span-1 lg:gap-1">
                  <button name="intent" value="save" className="btn-secondary flex-1 lg:btn-sm lg:flex-none">Save</button>
                  <button name="intent" value="pay" className="btn-primary flex-1 lg:btn-sm lg:flex-none">Mark paid</button>
                  <button formAction={deletePayroll.bind(null, p.id)} className="btn-sm text-slate-400 hover:text-rose-600" title="Remove">×</button>
                </span>
              </form>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="mb-4 font-semibold">Team</h2>
        <form action={createStaff} className="mb-5 grid grid-cols-2 items-end gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto]">
          <label className="col-span-2 sm:col-span-1"><span className="label">Name</span><input name="name" required className="input" /></label>
          <label><span className="label">Position</span><input name="position" required list="positions" className="input" /></label>
          <label><span className="label">Phone</span><input name="phone" className="input" /></label>
          <label><span className="label">Monthly salary</span><input name="salary" type="number" min="0" step="0.01" required className="input" /></label>
          <label><span className="label">Joined</span><input name="joinedAt" type="date" defaultValue={toDateInput(new Date())} className="input" /></label>
          <div className="col-span-2 sm:col-span-1"><SubmitButton className="btn-primary w-full">Add staff</SubmitButton></div>
          <datalist id="positions"><option>Washer</option><option>Ironing</option><option>Dry Cleaning</option><option>Counter</option><option>Delivery</option><option>Manager</option></datalist>
        </form>
        <div className="-mx-4 overflow-x-auto sm:mx-0">
          <table className="table table-stack">
            <thead><tr><th>Name</th><th>Position</th><th>Phone</th><th>Joined</th><th className="text-right">Salary</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {staff.map((s) => edit === s.id ? (
                <tr key={s.id}><td colSpan={7}>
                  <form action={updateStaff.bind(null, s.id)} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1.5fr_1fr_1fr_1fr_auto_auto]">
                    <input name="name" defaultValue={s.name} className="input col-span-2 sm:col-span-1" />
                    <input name="position" defaultValue={s.position} className="input" />
                    <input name="phone" defaultValue={s.phone ?? ""} className="input" />
                    <input name="salary" type="number" step="0.01" defaultValue={rupees(s.salary)} className="input" />
                    <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={s.active} /> Active</label>
                    <div className="col-span-2 flex gap-2 sm:col-span-1 sm:gap-1"><SubmitButton className="btn-primary flex-1 sm:btn-sm">Save</SubmitButton><a href={`/staff?month=${period}`} className="btn-secondary flex-1 sm:btn-sm">Close</a></div>
                  </form>
                </td></tr>
              ) : (
                <tr key={s.id} className={s.active ? "" : "opacity-50"}>
                  <td className="font-medium">{s.name}</td><td data-label="Position">{s.position}</td><td data-label="Phone">{s.phone}</td><td data-label="Joined">{fmtDate(s.joinedAt)}</td>
                  <td data-label="Salary" className="text-right">{money(s.salary, currency)}</td>
                  <td data-label="Status">{s.active ? <span className="badge bg-emerald-100 text-emerald-800">Active</span> : <span className="badge bg-slate-200">Inactive</span>}</td>
                  <td><a href={`/staff?month=${period}&edit=${s.id}`} className="text-sm text-brand-700 hover:underline sm:text-xs">Edit</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
