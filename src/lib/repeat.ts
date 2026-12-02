import "server-only";
import { prisma } from "@/lib/db";

export type RepeatOrder = {
  number: number;
  /** unitPrice in whole paise */
  items: { serviceId: string | null; description: string; quantity: number; unitPrice: number }[];
  intake: string;
  returnMode: string;
  address: string | null;
  express: boolean;
};

/** A customer's most recent non-cancelled order, priced at today's rates where the service is still offered. */
export async function loadLastOrder(customerId: string): Promise<RepeatOrder | null> {
  if (!customerId) return null;
  const o = await prisma.order.findFirst({
    where: { customerId, status: { not: "CANCELLED" } },
    orderBy: { receivedAt: "desc" },
    include: { items: { include: { service: { select: { id: true, price: true, active: true } } } } },
  });
  if (!o) return null;
  return {
    number: o.number,
    items: o.items.map((i) => {
      const live = i.service?.active ? i.service : null;
      return { serviceId: live?.id ?? null, description: i.description, quantity: i.quantity, unitPrice: live ? live.price : i.unitPrice };
    }),
    intake: o.intake,
    returnMode: o.returnMode,
    address: o.address,
    express: o.express,
  };
}
