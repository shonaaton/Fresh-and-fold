import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { fmtDate, money } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";
import { REFERRAL_REWARD_PERCENT } from "@/lib/constants";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const { currency } = await getSettings();
  const customers = await prisma.customer.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { email: { contains: q, mode: "insensitive" } }] } : undefined,
    orderBy: { name: "asc" },
    include: {
      orders: { where: { status: { not: "CANCELLED" } }, select: { total: true, receivedAt: true, payments: { select: { amount: true } } } },
      _count: { select: { referralRewards: { where: { status: "AVAILABLE" } } } },
    },
    take: 300,
  });

  return (
    <>
      <PageHeader title="Customers" subtitle={`${customers.length} customer${customers.length === 1 ? "" : "s"}${q ? ` matching "${q}"` : ""}`}
        actions={<Link href="/customers/new" className="btn-primary">+ New customer</Link>} />
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} type="search" placeholder="Search by name, phone or email" className="input min-w-0 flex-1 sm:max-w-sm sm:flex-none" />
        <button className="btn-secondary">Search</button>
      </form>
      <div className="card overflow-x-auto p-0">
        {customers.length === 0 ? <div className="p-5"><Empty>No customers found.</Empty></div> : (
          <table className="table table-stack">
            <thead><tr><th>Name</th><th>Phone</th><th className="text-right">Orders</th><th className="text-right">Total spent</th><th className="text-right">Balance due</th><th>Last visit</th></tr></thead>
            <tbody>
              {customers.map((c) => {
                const spent = c.orders.reduce((a, o) => a + o.total, 0);
                const paid = c.orders.reduce((a, o) => a + o.payments.reduce((x, p) => x + p.amount, 0), 0);
                const last = c.orders.reduce<Date | null>((a, o) => (!a || o.receivedAt > a ? o.receivedAt : a), null);
                const due = Math.max(0, spent - paid);
                return (
                  <tr key={c.id}>
                    <td><Link href={`/customers/${c.id}`} className="font-medium text-brand-700 hover:underline">{c.name}</Link>
                      {c._count.referralRewards > 0 && <span className="badge ml-2 bg-emerald-100 text-emerald-800" title="Referral discount available">🎁 {REFERRAL_REWARD_PERCENT}% off</span>}</td>
                    <td data-label="Phone"><a href={`tel:${c.phone}`} className="hover:underline">{c.phone}</a></td>
                    <td data-label="Orders" className="text-right">{c.orders.length}</td>
                    <td data-label="Total spent" className="text-right">{money(spent, currency)}</td>
                    <td data-label="Balance due" className={`text-right ${due > 0.009 ? "font-medium text-rose-700" : "text-slate-400"}`}>{money(due, currency)}</td>
                    <td data-label="Last visit">{fmtDate(last)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
