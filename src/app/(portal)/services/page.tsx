import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { money } from "@/lib/format";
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
        <form action={createService} className="card mb-6 grid items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <label><span className="label">New service</span><input name="name" required placeholder="e.g. Dry Clean - Jacket" className="input" /></label>
          <label><span className="label">Unit</span><select name="unit" className="input">{SERVICE_UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
          <label><span className="label">Price ({currency})</span><input name="price" type="number" min="0" step="0.01" required className="input" /></label>
          <SubmitButton>Add service</SubmitButton>
        </form>
      )}
      <div className="card overflow-x-auto p-0">
        {isAdmin ? (
          <div className="divide-y divide-slate-100">
            <div className="grid min-w-[620px] grid-cols-[2fr_1fr_1fr_60px_80px] gap-3 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <span>Service</span><span>Unit</span><span>Price</span><span>Active</span><span></span>
            </div>
            {services.map((s) => (
              <form key={s.id} action={updateService.bind(null, s.id)} className={`grid min-w-[620px] grid-cols-[2fr_1fr_1fr_60px_80px] items-center gap-3 px-4 py-2 ${s.active ? "" : "opacity-60"}`}>
                <input name="name" defaultValue={s.name} className="input" />
                <select name="unit" defaultValue={s.unit} className="input">{SERVICE_UNITS.map((u) => <option key={u}>{u}</option>)}</select>
                <input name="price" type="number" min="0" step="0.01" defaultValue={s.price} className="input" />
                <input name="active" type="checkbox" defaultChecked={s.active} className="h-4 w-4" title="Active" />
                <SubmitButton className="btn-secondary btn-sm">Save</SubmitButton>
              </form>
            ))}
          </div>
        ) : (
          <table className="table">
            <thead><tr><th>Service</th><th>Unit</th><th>Price</th></tr></thead>
            <tbody>
              {services.filter((s) => s.active).map((s) => (
                <tr key={s.id}><td>{s.name}</td><td>per {s.unit}</td><td>{money(s.price, currency)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
