import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { fmtDateTime, money, orderCode } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";
import PrintButton from "./PrintButton";

/** What's in the bag, e.g. "3 pcs · 1.6 kg" (pieces and weights are counted separately). */
function loadSummary(items: { quantity: number; service: { unit: string } | null }[]) {
  const kg = items.filter((i) => i.service?.unit === "kg").reduce((a, i) => a + i.quantity, 0);
  const pcs = items.filter((i) => i.service?.unit !== "kg").reduce((a, i) => a + i.quantity, 0);
  const r = (n: number) => Math.round(n * 100) / 100;
  return [pcs ? `${r(pcs)} pcs` : "", kg ? `${r(kg)} kg` : ""].filter(Boolean).join(" · ") || "—";
}

/** Today's route list for the delivery person: home pickups due today (or overdue) and orders out for delivery. */
export default async function RunsPage() {
  const { currency, businessName, phone } = await getSettings();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getTime() + 86400000);

  const include = { customer: { select: { name: true, phone: true, address: true } }, payments: { select: { amount: true } }, items: { select: { quantity: true, service: { select: { unit: true } } } } } as const;
  const [pickups, deliveries, later] = await Promise.all([
    prisma.order.findMany({
      where: { status: "PICKUP_SCHEDULED", OR: [{ pickupAt: null }, { pickupAt: { lt: tomorrow } }] },
      orderBy: [{ pickupAt: { sort: "asc", nulls: "last" } }, { number: "asc" }],
      include,
    }),
    prisma.order.findMany({ where: { status: "OUT_FOR_DELIVERY" }, orderBy: { number: "asc" }, include }),
    prisma.order.count({ where: { status: "PICKUP_SCHEDULED", pickupAt: { gte: tomorrow } } }),
  ]);

  const stops = [
    ...pickups.map((o) => ({ o, kind: "Pickup" as const })),
    ...deliveries.map((o) => ({ o, kind: "Delivery" as const })),
  ].map(({ o, kind }) => ({
    o, kind,
    due: Math.max(0, o.total - o.payments.reduce((a, p) => a + p.amount, 0)),
    load: loadSummary(o.items),
    address: o.address || o.customer.address || "",
  }));
  const toCollect = stops.reduce((a, s) => a + (s.kind === "Delivery" ? s.due : 0), 0);

  return (
    <>
      <PageHeader
        title="Today's pickups & deliveries"
        subtitle={`${now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} · ${pickups.length} pickup${pickups.length === 1 ? "" : "s"}, ${deliveries.length} deliver${deliveries.length === 1 ? "y" : "ies"} · collect ${money(toCollect, currency)} on deliveries`}
        actions={<><Link href="/orders" className="btn-secondary">← Orders</Link><PrintButton /></>}
      />
      <div className="mb-3 hidden text-sm print:block">{businessName}{phone ? ` · ${phone}` : ""} · printed {fmtDateTime(now)}</div>
      {later > 0 && <p className="no-print mb-3 text-sm text-slate-500">{later} more pickup{later === 1 ? " is" : "s are"} scheduled for later days and not on this sheet.</p>}

      {stops.length === 0 ? <Empty>No pickups or deliveries today.</Empty> : (
        <div className="card overflow-x-auto p-0 print:border-0 print:shadow-none">
          <table className="table table-stack print:text-[12px]">
            <thead><tr><th>#</th><th>Stop</th><th>Customer</th><th>Address</th><th className="text-right">Collect</th><th>Notes</th><th className="w-14">Done</th></tr></thead>
            <tbody>
              {stops.map(({ o, kind, due, load, address }, i) => {
                const overdue = kind === "Pickup" && o.pickupAt && o.pickupAt < today;
                return (
                  <tr key={o.id} className="break-inside-avoid">
                    <td className="font-semibold">{i + 1}</td>
                    <td data-label="Stop">
                      <span className={`badge ${kind === "Pickup" ? "bg-violet-100 text-violet-800" : "bg-teal-100 text-teal-800"}`}>{kind === "Pickup" ? "🏠 Pickup" : "🚚 Delivery"}</span>
                      <div><Link href={`/orders/${o.id}`} className="font-medium text-brand-700 hover:underline">{orderCode(o.number)}</Link>{o.express && <b> · EXPRESS</b>}</div>
                      {kind === "Pickup"
                        ? <div className={`text-xs ${overdue ? "font-medium text-rose-700" : "text-slate-500"}`}>{o.pickupAt ? fmtDateTime(o.pickupAt) : "Time not set"}{overdue && " · overdue"}</div>
                        : <div className="text-xs text-slate-500">{load}</div>}
                    </td>
                    <td data-label="Customer"><div className="font-medium">{o.customer.name}</div><a href={`tel:${o.customer.phone}`} className="text-sm text-brand-700 hover:underline print:text-black">{o.customer.phone}</a></td>
                    <td data-label="Address" className="max-w-64 whitespace-normal">{address || <span className="text-rose-700">No address</span>}</td>
                    <td data-label="Collect" className={`text-right font-semibold ${due > 0 ? "text-rose-700 print:text-black" : "text-emerald-700"}`}>{due > 0 ? money(due, currency) : "Paid"}</td>
                    <td data-label="Notes" className="max-w-56 whitespace-normal text-xs">{o.notes}</td>
                    <td data-label="Done"><span className="inline-block h-5 w-5 border border-slate-400" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
