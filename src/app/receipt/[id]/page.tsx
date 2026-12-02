import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { fmtDate, fmtDateTime, money, orderCode } from "@/lib/format";
import PrintButton from "./PrintButton";

export const dynamic = "force-dynamic";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [order, s] = await Promise.all([
    prisma.order.findUnique({ where: { id }, include: { customer: true, items: true, payments: true } }),
    getSettings(),
  ]);
  if (!order) notFound();
  const paid = order.payments.reduce((a, p) => a + p.amount, 0);
  const due = Math.max(0, order.total - paid);
  const c = s.currency;

  return (
    <div className="mx-auto my-6 max-w-sm bg-white p-6 font-mono text-[13px] text-black shadow print:my-0 print:shadow-none">
      <div className="text-center">
        <div className="text-base font-bold">{s.businessName}</div>
        {s.address && <div>{s.address}</div>}
        {s.phone && <div>Ph: {s.phone}</div>}
      </div>
      <hr className="my-3 border-dashed border-black" />
      <div className="flex justify-between"><span>Order</span><b>{orderCode(order.number)}</b></div>
      <div className="flex justify-between"><span>Date</span><span>{fmtDateTime(order.receivedAt)}</span></div>
      <div className="flex justify-between"><span>Due</span><span>{fmtDate(order.dueAt)}{order.express ? " (EXPRESS)" : ""}</span></div>
      <div className="flex justify-between"><span>Customer</span><span>{order.customer.name}</span></div>
      <div className="flex justify-between"><span>Phone</span><span>{order.customer.phone}</span></div>
      <hr className="my-3 border-dashed border-black" />
      {order.items.map((i) => (
        <div key={i.id} className="mb-1">
          <div>{i.description}</div>
          <div className="flex justify-between pl-2"><span>{i.quantity} x {money(i.unitPrice, c)}</span><span>{money(i.amount, c)}</span></div>
        </div>
      ))}
      <hr className="my-3 border-dashed border-black" />
      <div className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotal, c)}</span></div>
      {order.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>-{money(order.discount, c)}</span></div>}
      {order.tax > 0 && <div className="flex justify-between"><span>Tax</span><span>{money(order.tax, c)}</span></div>}
      <div className="flex justify-between text-base font-bold"><span>TOTAL</span><span>{money(order.total, c)}</span></div>
      <div className="flex justify-between"><span>Paid</span><span>{money(paid, c)}</span></div>
      <div className="flex justify-between font-bold"><span>{due > 0.009 ? "BALANCE DUE" : "STATUS"}</span><span>{due > 0.009 ? money(due, c) : "PAID"}</span></div>
      {order.notes && <><hr className="my-3 border-dashed border-black" /><div>Note: {order.notes}</div></>}
      <hr className="my-3 border-dashed border-black" />
      <div className="text-center">{s.receiptNote}</div>
      <PrintButton />
    </div>
  );
}
