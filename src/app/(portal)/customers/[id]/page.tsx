import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { fmtDate, money, orderCode } from "@/lib/format";
import { Empty, PageHeader, Stat, StatusBadge } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import CustomerForm from "../CustomerForm";
import { deleteCustomer, updateCustomer } from "../actions";

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const [customer, { currency }, user] = await Promise.all([
    prisma.customer.findUnique({ where: { id }, include: { orders: { orderBy: { receivedAt: "desc" }, include: { payments: true } } } }),
    getSettings(),
    getUser(),
  ]);
  if (!customer) notFound();

  const active = customer.orders.filter((o) => o.status !== "CANCELLED");
  const spent = active.reduce((a, o) => a + o.total, 0);
  const paid = active.reduce((a, o) => a + o.payments.reduce((x, p) => x + p.amount, 0), 0);
  const due = Math.max(0, spent - paid);

  return (
    <>
      <PageHeader title={customer.name} subtitle={`Customer since ${fmtDate(customer.createdAt)} · ${customer.phone}`}
        actions={<Link href={`/orders/new?customer=${customer.id}`} className="btn-primary">+ New order</Link>} />
      {error === "has-orders" && <p className="mb-4 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">This customer has orders, so they can&apos;t be deleted.</p>}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Orders" value={String(active.length)} />
        <Stat label="Total spent" value={money(spent, currency)} />
        <div className="col-span-2 sm:col-span-1"><Stat label="Balance due" value={money(due, currency)} tone={due > 0.009 ? "bad" : "default"} /></div>
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="card overflow-x-auto p-0 lg:col-span-3">
          <h2 className="px-4 pb-1 pt-4 font-semibold sm:px-5">Order history</h2>
          {customer.orders.length === 0 ? <div className="p-4"><Empty>No orders yet.</Empty></div> : (
            <table className="table table-stack">
              <thead><tr><th>Order</th><th>Date</th><th>Status</th><th className="text-right">Total</th><th className="text-right">Due</th></tr></thead>
              <tbody>
                {customer.orders.map((o) => {
                  const oDue = o.status === "CANCELLED" ? 0 : Math.max(0, o.total - o.payments.reduce((a, p) => a + p.amount, 0));
                  return (
                    <tr key={o.id}>
                      <td><Link className="font-medium text-brand-700 hover:underline" href={`/orders/${o.id}`}>{orderCode(o.number)}</Link></td>
                      <td data-label="Date">{fmtDate(o.receivedAt)}</td>
                      <td data-label="Status"><StatusBadge status={o.status} /></td>
                      <td data-label="Total" className="text-right">{money(o.total, currency)}</td>
                      <td data-label="Due" className={`text-right ${oDue > 0.009 ? "text-rose-700" : "text-slate-400"}`}>{money(oDue, currency)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <div className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">Details</h2>
          <CustomerForm action={updateCustomer.bind(null, customer.id)} customer={customer} submitLabel="Update" />
          {user?.role === "ADMIN" && customer.orders.length === 0 && (
            <form action={deleteCustomer.bind(null, customer.id)} className="mt-4 border-t border-slate-100 pt-4">
              <SubmitButton className="btn-danger btn-sm" confirm="Delete this customer permanently?">Delete customer</SubmitButton>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
