import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { fmtDate, orderCode } from "@/lib/format";
import { Barcode } from "@/components/Barcode";
import PrintButton from "../PrintButton";

export const dynamic = "force-dynamic";

/** Most tags we print for one order line, so a "50 kg" line doesn't print 50 tags. */
const MAX_PER_LINE = 30;

export default async function TagsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { customer: { select: { name: true } }, items: { include: { service: { select: { unit: true } } } } },
  });
  if (!order) notFound();
  const code = orderCode(order.number);

  // One tag per garment for piece/pair/set items; one tag per line for items sold by weight.
  const tags = order.items.flatMap((i) => {
    const perPiece = i.service?.unit !== "kg" && Number.isInteger(i.quantity);
    const n = perPiece ? Math.min(Math.max(1, i.quantity), MAX_PER_LINE) : 1;
    return Array.from({ length: n }, () => i.description);
  });

  return (
    <div className="mx-auto my-6 max-w-3xl bg-white p-4 text-black print:my-0 print:p-0">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 font-sans">
        <div>
          <h1 className="text-lg font-semibold">Garment tags · {code}</h1>
          <p className="text-sm text-slate-500">{tags.length} tag{tags.length === 1 ? "" : "s"}. Scanning any tag opens this order.</p>
        </div>
        <Link href={`/receipt/${order.id}`} className="text-sm text-brand-700 hover:underline">← Back to receipt</Link>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 print:grid-cols-3">
        {tags.map((desc, i) => (
          <div key={i} className="break-inside-avoid rounded border border-dashed border-black p-2 text-center font-mono text-[11px] leading-tight">
            <div className="flex justify-between font-bold"><span>{code}</span><span>{i + 1}/{tags.length}</span></div>
            <div className="truncate">{order.customer.name}</div>
            <div className="truncate">{desc}</div>
            <Barcode value={code} module={1.5} height={36} className="mt-1" />
            <div className="mt-0.5">Due {fmtDate(order.dueAt)}{order.express ? " · EXPRESS" : ""}</div>
          </div>
        ))}
      </div>
      <div className="mx-auto max-w-sm"><PrintButton /></div>
    </div>
  );
}
