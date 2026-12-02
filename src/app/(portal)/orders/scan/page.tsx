import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { parseOrderCode } from "@/lib/barcode";
import { orderCode } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import ScanBox from "./ScanBox";

export default async function ScanPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code = "" } = await searchParams;
  let error = "";
  if (code.trim()) {
    // Accept "FF-00012" from a barcode, or a bare number typed by hand.
    const n = parseOrderCode(code) ?? (/^\s*\d{1,9}\s*$/.test(code) ? Number(code) : null);
    const order = n ? await prisma.order.findUnique({ where: { number: n }, select: { id: true } }) : null;
    if (order) redirect(`/orders/${order.id}`);
    error = n ? `No order ${orderCode(n)} found.` : `"${code.trim()}" is not an order code.`;
  }
  return (
    <>
      <PageHeader title="Scan an order" subtitle="Scan the barcode on a receipt or garment tag to open its order." />
      <ScanBox error={error} lastCode={code.trim()} />
    </>
  );
}
