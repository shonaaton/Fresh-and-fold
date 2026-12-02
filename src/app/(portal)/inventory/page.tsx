import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { fmtDateTime, lineAmount, money, rupees } from "@/lib/format";
import { PageHeader, Stat } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { adjustStock, createItem, deleteItem, updateItem } from "./actions";

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams;
  const [items, movements, { currency }, user] = await Promise.all([
    prisma.inventoryItem.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    prisma.inventoryMovement.findMany({ orderBy: { createdAt: "desc" }, take: 15, include: { item: { select: { name: true, unit: true } } } }),
    getSettings(),
    getUser(),
  ]);
  const isAdmin = user?.role === "ADMIN";
  const low = items.filter((i) => i.quantity <= i.reorderLevel);
  const value = items.reduce((a, i) => a + lineAmount(i.quantity, i.unitCost), 0);

  return (
    <>
      <PageHeader title="Inventory" subtitle="Detergents, chemicals and packaging. Record stock in when you buy and stock out as you use." />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Items tracked" value={String(items.length)} />
        <Stat label="Low stock" value={String(low.length)} tone={low.length ? "warn" : "good"} hint={low.map((i) => i.name).join(", ") || "All stocked"} />
        {isAdmin && <div className="col-span-2 sm:col-span-1"><Stat label="Stock value" value={money(value, currency)} /></div>}
      </div>

      {isAdmin && (
        <form action={createItem} className="card mb-6 grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto]">
          <label className="col-span-2 sm:col-span-1"><span className="label">New item</span><input name="name" required className="input" placeholder="e.g. Bleach" /></label>
          <label><span className="label">Category</span><input name="category" list="cats" className="input" defaultValue="Supplies" /></label>
          <label><span className="label">Unit</span><input name="unit" className="input" defaultValue="pcs" /></label>
          <label><span className="label">Opening qty</span><input name="quantity" type="number" min="0" step="0.01" className="input" defaultValue="0" /></label>
          <label><span className="label">Reorder at</span><input name="reorderLevel" type="number" min="0" step="0.01" className="input" defaultValue="0" /></label>
          <label><span className="label">Unit cost</span><input name="unitCost" type="number" min="0" step="0.01" className="input" defaultValue="0" /></label>
          <div className="col-span-2 sm:col-span-1"><SubmitButton className="btn-primary w-full">Add item</SubmitButton></div>
          <datalist id="cats"><option>Chemicals</option><option>Packaging</option><option>Supplies</option><option>Equipment</option></datalist>
        </form>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card overflow-x-auto p-0 xl:col-span-2">
          <table className="table table-stack">
            <thead><tr><th>Item</th><th className="text-right">In stock</th><th>Stock in / out</th>{isAdmin && <th></th>}</tr></thead>
            <tbody>
              {items.map((i) => {
                const isLow = i.quantity <= i.reorderLevel;
                if (isAdmin && edit === i.id) {
                  return (
                    <tr key={i.id}><td colSpan={4}>
                      <form action={updateItem.bind(null, i.id)} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
                        <label className="col-span-2 sm:col-span-1"><span className="label">Name</span><input name="name" defaultValue={i.name} className="input" /></label>
                        <label><span className="label">Category</span><input name="category" defaultValue={i.category} className="input" /></label>
                        <label><span className="label">Unit</span><input name="unit" defaultValue={i.unit} className="input" /></label>
                        <label><span className="label">Reorder at</span><input name="reorderLevel" type="number" step="0.01" defaultValue={i.reorderLevel} className="input" /></label>
                        <label><span className="label">Unit cost</span><input name="unitCost" type="number" step="0.01" defaultValue={rupees(i.unitCost)} className="input" /></label>
                        <div className="col-span-2 flex gap-2 sm:col-span-1"><SubmitButton className="btn-primary flex-1 sm:btn-sm">Save</SubmitButton><a href="/inventory" className="btn-secondary flex-1 sm:btn-sm">Close</a></div>
                      </form>
                      <form action={deleteItem.bind(null, i.id)} className="mt-2"><SubmitButton className="btn-danger btn-sm" confirm={`Delete ${i.name} and its stock history?`}>Delete item</SubmitButton></form>
                    </td></tr>
                  );
                }
                return (
                  <tr key={i.id} className={isLow ? "bg-amber-50/60" : ""}>
                    <td><div className="font-medium">{i.name}</div><div className="text-xs text-slate-500">{i.category}{isAdmin && i.unitCost > 0 ? ` · ${money(i.unitCost, currency)}/${i.unit}` : ""}</div></td>
                    <td data-label="In stock" className="text-right whitespace-nowrap">
                      <span className={isLow ? "font-semibold text-amber-700" : "font-medium"}>{i.quantity} {i.unit}</span>
                      {isLow && <div className="text-xs text-amber-700">reorder (min {i.reorderLevel})</div>}
                    </td>
                    <td>
                      <form action={adjustStock.bind(null, i.id)} className="mt-2 flex flex-wrap items-center gap-1.5 sm:mt-0">
                        <select name="direction" className="input w-20 px-2 py-1"><option value="in">+ In</option><option value="out">− Out</option></select>
                        <input name="qty" type="number" min="0.01" step="0.01" required placeholder="Qty" className="input w-20 px-2 py-1" />
                        <input name="reason" placeholder="Reason" className="input min-w-24 flex-1 px-2 py-1 sm:w-32 sm:flex-none" />
                        {isAdmin && i.unitCost > 0 && <label className="flex items-center gap-1 text-xs text-slate-500" title="Book purchase in Expenses (stock in only)"><input type="checkbox" name="expense" /> expense</label>}
                        <SubmitButton className="btn-secondary btn-sm">Save</SubmitButton>
                      </form>
                    </td>
                    {isAdmin && <td><a href={`/inventory?edit=${i.id}`} className="text-sm text-brand-700 hover:underline sm:text-xs">Edit item</a></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Recent stock movements</h2>
          <ul className="space-y-2 text-sm">
            {movements.map((m) => (
              <li key={m.id} className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <div><div>{m.item.name}</div><div className="text-xs text-slate-500">{m.reason} · {fmtDateTime(m.createdAt)}</div></div>
                <span className={m.change > 0 ? "text-emerald-700" : "text-rose-700"}>{m.change > 0 ? "+" : ""}{m.change} {m.item.unit}</span>
              </li>
            ))}
            {movements.length === 0 && <li className="text-slate-500">No movements yet.</li>}
          </ul>
        </div>
      </div>
    </>
  );
}
