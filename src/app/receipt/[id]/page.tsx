import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { fmtDate, fmtDateTime, money, orderCode } from "@/lib/format";
import PrintButton from "./PrintButton";
import { Barcode } from "@/components/Barcode";
import Link from "next/link";
import { ensureReferralCode } from "@/lib/referral";
import { INTAKE_LABEL, REFERRAL_NEW_PERCENT, REFERRAL_REWARD_PERCENT, RETURN_LABEL } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [order, s] = await Promise.all([
    prisma.order.findUnique({ where: { id }, include: { customer: true, items: true, payments: true } }),
    getSettings(),
  ]);
  if (!order) notFound();
  const referralCode = order.customer.referralCode ?? (await ensureReferralCode(order.customer.id));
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
      <div className="mb-2 text-center"><Barcode value={orderCode(order.number)} module={2} height={44} /></div>
      <div className="flex justify-between"><span>Order</span><b>{orderCode(order.number)}</b></div>
      <div className="flex justify-between"><span>Date</span><span>{fmtDateTime(order.receivedAt)}</span></div>
      <div className="flex justify-between"><span>Due</span><span>{fmtDate(order.dueAt)}{order.express ? " (EXPRESS)" : ""}</span></div>
      <div className="flex justify-between"><span>Customer</span><span>{order.customer.name}</span></div>
      <div className="flex justify-between"><span>Phone</span><span>{order.customer.phone}</span></div>
      <div className="flex justify-between"><span>In / Back</span><span>{INTAKE_LABEL[order.intake]} / {RETURN_LABEL[order.returnMode]}</span></div>
      {order.address && (order.intake === "PICKUP" || order.returnMode === "DELIVERY") && <div>Address: {order.address}</div>}
      <hr className="my-3 border-dashed border-black" />
      {order.items.map((i) => (
        <div key={i.id} className="mb-1">
          <div>{i.description}</div>
          <div className="flex justify-between pl-2"><span>{i.quantity} x {money(i.unitPrice, c)}</span><span>{money(i.amount, c)}</span></div>
        </div>
      ))}
      <hr className="my-3 border-dashed border-black" />
      <div className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotal, c)}</span></div>
      {order.referralDiscount > 0 && <div className="flex justify-between"><span>Referral discount</span><span>-{money(order.referralDiscount, c)}</span></div>}
      {order.discount - order.referralDiscount > 0.009 && <div className="flex justify-between"><span>Discount</span><span>-{money(order.discount - order.referralDiscount, c)}</span></div>}
      {order.tax > 0 && <div className="flex justify-between"><span>Tax</span><span>{money(order.tax, c)}</span></div>}
      <div className="flex justify-between text-base font-bold"><span>TOTAL</span><span>{money(order.total, c)}</span></div>
      <div className="flex justify-between"><span>Paid</span><span>{money(paid, c)}</span></div>
      <div className="flex justify-between font-bold"><span>{due > 0.009 ? "BALANCE DUE" : "STATUS"}</span><span>{due > 0.009 ? money(due, c) : "PAID"}</span></div>
      {order.notes && <><hr className="my-3 border-dashed border-black" /><div>Note: {order.notes}</div></>}
      <hr className="my-3 border-dashed border-black" />
      <div className="text-center">{s.receiptNote}</div>
      <div className="mt-3 border border-dashed border-black p-2 text-center text-[12px]">
        Refer a friend! Your code: <b className="tracking-wider">{referralCode}</b><br />
        They get {REFERRAL_NEW_PERCENT}% off their first order, you get {REFERRAL_REWARD_PERCENT}% off your next.
      </div>
      <PrintButton />
      <Link href={`/receipt/${order.id}/tags`} className="no-print btn-secondary mt-2 w-full font-sans">🏷 Print garment tags</Link>
    </div>
  );
}
