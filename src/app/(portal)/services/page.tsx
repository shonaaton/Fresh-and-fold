import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { money, rupees } from "@/lib/format";
import { SERVICE_UNITS } from "@/lib/constants";
import { PageHeader } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { createService, updateService } from "./actions";

export default async function ServicesPage() {
  const [services, { currency }, user] = await Promise.all([
    prisma.service.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] }),
    getSettings(),
    getUser(),
  ]);
  const isAdmin = user?.role === "ADMIN";

  return (
    <>
      <PageHeader title="Services & prices" subtitle="The price list used when creating orders. Price changes don't affect existing orders." />
      {isAdmin && (
        <form action={createService} className="card mb-6 grid grid-cols-2 items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <label className="col-span-2 sm:col-span-1"><span className="label">New service</span><input name="name" required placeholder="e.g. Dry Clean - Jacket" className="input" /></label>
          <label><span className="label">Unit</span><select name="unit" className="input">{SERVICE_UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
          <label><span className="label">Price ({currency})</span><input name="price" type="number" min="0" step="0.01" required className="input" inputMode="decimal" /></label>
          <div className="col-span-2 sm:col-span-1"><SubmitButton className="btn-primary w-full">Add service</SubmitButton></div>
        </form>
      )}
      <div className="card p-0">
        {isAdmin ? (
          <div className="divide-y divide-slate-100">
            <div className="hidden grid-cols-[2fr_1fr_1fr_70px_80px] gap-3 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid">
              <span>Service</span><span>Unit</span><span>Price ({currency})</span><span>Active</span><span></span>
            </div>
            {services.map((s) => (
              <form key={s.id} action={updateService.bind(null, s.id)}
                className={`grid grid-cols-2 gap-x-3 gap-y-2 px-4 py-4 sm:grid-cols-[2fr_1fr_1fr_70px_80px] sm:items-center sm:py-2 ${s.active ? "" : "bg-slate-50 opacity-70"}`}>
                <label className="col-span-2 sm:col-span-1"><span className="label sm:hidden">Service</span><input name="name" defaultValue={s.name} className="input font-medium" /></label>
                <label><span className="label sm:hidden">Unit</span><select name="unit" defaultValue={s.unit} className="input">{SERVICE_UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
                <label><span className="label sm:hidden">Price ({currency})</span><input name="price" type="number" min="0" step="0.01" defaultValue={rupees(s.price)} className="input" inputMode="decimal" /></label>
                <label className="flex items-center gap-2 text-sm text-slate-600"><input name="active" type="checkbox" defaultChecked={s.active} className="h-5 w-5 accent-brand-700" /><span className="sm:hidden">Active</span></label>
                <SubmitButton className="btn-secondary sm:btn-sm">Save</SubmitButton>
              </form>
            ))}
          </div>
        ) : (
          <table className="table table-stack">
            <thead><tr><th>Service</th><th>Unit</th><th>Price</th></tr></thead>
            <tbody>
              {services.filter((s) => s.active).map((s) => (
                <tr key={s.id}><td className="font-medium">{s.name}</td><td data-label="Unit">per {s.unit}</td><td data-label="Price">{money(s.price, currency)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
