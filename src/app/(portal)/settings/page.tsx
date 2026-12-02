import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { fmtDate } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { ActionForm } from "./forms";
import { changeMyPassword, createUser, resetPassword, saveBusiness, toggleUser } from "./actions";

export default async function SettingsPage() {
  const me = await requireAdmin();
  const [s, users] = await Promise.all([getSettings(), prisma.user.findMany({ orderBy: { createdAt: "asc" } })]);

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 font-semibold">Business details</h2>
          <ActionForm action={saveBusiness} submit="Save details" className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="label">Business name</span><input name="businessName" defaultValue={s.businessName} required className="input" /></label>
            <label><span className="label">Phone</span><input name="phone" defaultValue={s.phone} className="input" /></label>
            <label><span className="label">Email</span><input name="email" defaultValue={s.email} className="input" /></label>
            <label className="sm:col-span-2"><span className="label">Address (printed on receipts)</span><input name="address" defaultValue={s.address} className="input" /></label>
            <label><span className="label">Currency symbol</span><input name="currency" defaultValue={s.currency} className="input" maxLength={4} /></label>
            <label><span className="label">Tax / GST % on orders</span><input name="taxRate" type="number" step="0.01" min="0" max="100" defaultValue={s.taxRate} className="input" /></label>
            <label className="sm:col-span-2"><span className="label">Receipt footer</span><input name="receiptNote" defaultValue={s.receiptNote} className="input" /></label>
          </ActionForm>
        </section>

        <section className="card">
          <h2 className="mb-4 font-semibold">Change my password</h2>
          <ActionForm action={changeMyPassword} submit="Change password" className="grid gap-4">
            <label><span className="label">Current password</span><input name="current" type="password" required className="input" autoComplete="current-password" /></label>
            <label><span className="label">New password (8+ characters)</span><input name="next" type="password" required minLength={8} className="input" autoComplete="new-password" /></label>
            <label><span className="label">Confirm new password</span><input name="confirm" type="password" required minLength={8} className="input" autoComplete="new-password" /></label>
          </ActionForm>
        </section>

        <section className="card lg:col-span-2">
          <h2 className="mb-1 font-semibold">Portal logins</h2>
          <p className="mb-4 text-sm text-slate-500"><b>Admin</b> can see everything. <b>Staff</b> can manage orders, customers and inventory, but not payments, expenses, payroll, reports or settings.</p>
          <ActionForm action={createUser} submit="Create login" className="mb-6 grid items-end gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_120px_auto]">
            <label><span className="label">Name</span><input name="name" required className="input" /></label>
            <label><span className="label">Email</span><input name="email" type="email" required className="input" /></label>
            <label><span className="label">Password</span><input name="password" type="password" required minLength={8} className="input" autoComplete="new-password" /></label>
            <label><span className="label">Role</span><select name="role" className="input"><option value="STAFF">Staff</option><option value="ADMIN">Admin</option></select></label>
          </ActionForm>
          <div className="-mx-4 overflow-x-auto sm:mx-0">
            <table className="table table-stack">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th><th>Status</th><th>Reset password</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="font-medium">{u.name}{u.id === me.id && <span className="ml-1 text-xs text-slate-500">(you)</span>}</td>
                    <td data-label="Email" className="break-all">{u.email}</td>
                    <td data-label="Role"><span className={`badge ${u.role === "ADMIN" ? "bg-brand-100 text-brand-700" : "bg-slate-100"}`}>{u.role}</span></td>
                    <td data-label="Created">{fmtDate(u.createdAt)}</td>
                    <td data-label="Status">
                      {u.id === me.id ? <span className="badge bg-emerald-100 text-emerald-800">Active</span> : (
                        <form action={toggleUser.bind(null, u.id)}>
                          <SubmitButton className={`badge ${u.active ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>{u.active ? "Active · disable" : "Disabled · enable"}</SubmitButton>
                        </form>
                      )}
                    </td>
                    <td>
                      {u.id !== me.id && (
                        <ActionForm action={resetPassword.bind(null, u.id)} submit="Set" className="mt-1 flex items-center gap-2 sm:mt-0">
                          <input name="password" type="password" minLength={8} required placeholder="New password" className="input min-w-0 flex-1 py-1 sm:w-40 sm:flex-none" autoComplete="new-password" />
                        </ActionForm>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
