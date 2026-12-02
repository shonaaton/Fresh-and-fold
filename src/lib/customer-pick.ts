import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

/** What the new-order form needs to know about a customer. */
export type PickCustomer = { id: string; name: string; phone: string; address: string; isNew: boolean; orders: number; rewards: number };

const select = {
  id: true, name: true, phone: true, address: true, referredById: true,
  _count: { select: { orders: { where: { status: { not: "CANCELLED" } } }, referralRewards: { where: { status: "AVAILABLE" } } } },
} satisfies Prisma.CustomerSelect;

function toPick(c: Prisma.CustomerGetPayload<{ select: typeof select }>): PickCustomer {
  return {
    id: c.id, name: c.name, phone: c.phone, address: c.address ?? "",
    isNew: !c.referredById && c._count.orders === 0,
    orders: c._count.orders,
    rewards: c._count.referralRewards,
  };
}

export const PICK_LIMIT = 25;

/** Customers matching a name or phone fragment (newest first when the search is empty). */
export async function findCustomers(q: string): Promise<PickCustomer[]> {
  const s = q.trim().slice(0, 60);
  const rows = await prisma.customer.findMany({
    where: s ? { OR: [{ name: { contains: s, mode: "insensitive" } }, { phone: { contains: s } }] } : undefined,
    orderBy: s ? { name: "asc" } : { createdAt: "desc" },
    take: PICK_LIMIT,
    select,
  });
  return rows.map(toPick);
}

export async function getPickCustomer(id: string): Promise<PickCustomer | null> {
  if (!id) return null;
  const c = await prisma.customer.findUnique({ where: { id }, select });
  return c ? toPick(c) : null;
}
